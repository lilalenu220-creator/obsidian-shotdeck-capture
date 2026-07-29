const {
  MarkdownRenderChild,
  Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  normalizePath,
} = require('obsidian');

const {
  latestProcessedTargetPath,
  processInboxContent,
  remapSettingsAfterRename,
} = require('./inbox');
const {
  collectDocumentGallery,
  createGalleryViewState,
  galleryButtonDelta,
  galleryKeyboardDelta,
  galleryThumbnailIndex,
  galleryWheelAction,
  moveGalleryViewState,
  replaceShotImageAtIndex,
  replaceShotImageAtLine,
  replaceShotImageById,
} = require('./images');
const { normalizeDocumentLayout } = require('./layout');
const { filmFileName, mergeShotIntoDocument } = require('./merge');
const { parseShotDeckHtml } = require('./parser');
const { runStartupTask } = require('./startup');

const DEFAULT_SETTINGS = {
  inboxPath: 'ShotDeck/_Inbox/ShotDeck Inbox.md',
  libraryFolder: 'ShotDeck/Film Library',
  enableImageLightbox: true,
};

class ShotDeckCapturePlugin extends Plugin {
  async onload() {
    const settingsResult = await runStartupTask('load settings', () => this.loadSettings());
    if (!settingsResult.ok) this.settings = { ...DEFAULT_SETTINGS };
    this.processing = false;
    this.pendingTimer = null;

    this.addSettingTab(new ShotDeckCaptureSettingTab(this.app, this));
    this.addCommand({
      id: 'process-shotdeck-inbox',
      name: '处理 ShotDeck Inbox',
      callback: () => this.processInbox(true),
    });

    this.registerEvent(this.app.vault.on('create', (file) => this.scheduleInbox(file)));
    this.registerEvent(this.app.vault.on('modify', (file) => this.scheduleInbox(file)));
    this.registerEvent(this.app.vault.on('rename', (file, oldPath) => (
      this.handlePathRename(file, oldPath)
    )));
    this.registerDomEvent(document, 'click', (event) => {
      if (!this.settings.enableImageLightbox) return;
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }

      const image = event.target;
      if (image?.tagName !== 'IMG') return;
      if (!image.closest('.workspace-leaf-content')) return;
      if (image.closest('.shotdeck-lightbox-modal, .image-toolkit-view-container')) return;

      const source = image.currentSrc || image.src;
      const rect = image.getBoundingClientRect();
      const isLargeEnough = rect.width >= 96 || rect.height >= 72
        || image.naturalWidth >= 128 || image.naturalHeight >= 128;
      if (!source || !isLargeEnough) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const gallery = collectDocumentGallery(image);
      new ImageLightboxModal(this.app, gallery).open();
    }, { capture: true });
    this.registerMarkdownPostProcessor((element, context) => {
      const callouts = [];
      if (element.matches?.('.callout[data-callout="shotdeck-image"]')) callouts.push(element);
      callouts.push(...element.querySelectorAll('.callout[data-callout="shotdeck-image"]'));

      for (const callout of callouts) {
        if (callout.dataset.shotdeckDropReady === 'true') continue;
        callout.dataset.shotdeckDropReady = 'true';
        const section = context.getSectionInfo(callout) || context.getSectionInfo(element);
        context.addChild(new ShotDeckImageDropChild(
          callout,
          this,
          context.sourcePath,
          callout.dataset.calloutMetadata || '',
          section?.lineStart,
        ));
      }
    });

    await runStartupTask('ensure inbox', () => this.ensureInbox());
    await runStartupTask('normalize library', () => this.normalizeLibraryDocuments());
    this.app.workspace.onLayoutReady(async () => {
      await runStartupTask('normalize library after layout ready', () => (
        this.normalizeLibraryDocuments()
      ));
    });
    this.scheduleInbox(this.app.vault.getAbstractFileByPath(this.inboxPath));
  }

  onunload() {
    if (this.pendingTimer) window.clearTimeout(this.pendingTimer);
  }

  get inboxPath() {
    return normalizePath(this.settings.inboxPath);
  }

  get libraryFolder() {
    return normalizePath(this.settings.libraryFolder);
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
    await this.ensureInbox();
  }

  async handlePathRename(file, oldPath) {
    const result = remapSettingsAfterRename(this.settings, oldPath, file.path);
    if (!result.changed) return;

    this.settings = result.settings;
    await this.saveSettings();
    const inbox = this.app.vault.getAbstractFileByPath(this.inboxPath);
    this.scheduleInbox(inbox);
    new Notice('ShotDeck：已自动跟随文件夹重命名');
  }

  scheduleInbox(file) {
    if (!(file instanceof TFile) || file.path !== this.inboxPath) return;
    if (this.pendingTimer) window.clearTimeout(this.pendingTimer);
    this.pendingTimer = window.setTimeout(() => {
      this.pendingTimer = null;
      this.processInbox(false);
    }, 250);
  }

  async ensureFolder(folderPath) {
    const segments = normalizePath(folderPath).split('/').filter(Boolean);
    let current = '';
    for (const segment of segments) {
      current = current ? `${current}/${segment}` : segment;
      if (!this.app.vault.getAbstractFileByPath(current)) {
        await this.app.vault.createFolder(current);
      }
    }
  }

  async ensureInbox() {
    const separator = this.inboxPath.lastIndexOf('/');
    const folder = separator >= 0 ? this.inboxPath.slice(0, separator) : '';
    if (folder) await this.ensureFolder(folder);
    if (!this.app.vault.getAbstractFileByPath(this.inboxPath)) {
      await this.app.vault.create(
        this.inboxPath,
        '# ShotDeck Inbox\n\n> 此文件由 ShotDeck Capture 自动处理，请勿在这里存放长期笔记。\n',
      );
    }
  }

  async normalizeLibraryDocuments() {
    const prefix = `${this.libraryFolder}/`;
    const files = this.app.vault.getMarkdownFiles().filter((file) => (
      file.path.startsWith(prefix) && file.path !== this.inboxPath
    ));

    for (const file of files) {
      const current = await this.app.vault.read(file);
      const normalized = normalizeDocumentLayout(current);
      if (normalized !== current) await this.app.vault.modify(file, normalized);
    }
  }

  async importDroppedImages(files, sourcePath, shotId, lineStart, calloutIndex) {
    const imageFiles = Array.from(files || []).filter((file) => (
      file.type?.startsWith('image/')
      || /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i.test(file.name || '')
    ));
    if (imageFiles.length === 0) {
      new Notice('请拖入 JPG、PNG、WebP 等图片文件');
      return;
    }

    const sourceFile = this.app.vault.getAbstractFileByPath(normalizePath(sourcePath));
    if (!(sourceFile instanceof TFile)) {
      new Notice('无法定位当前 ShotDeck 笔记');
      return;
    }

    const attachmentPaths = [];
    for (const file of imageFiles) {
      const attachmentPath = normalizePath(
        await this.app.fileManager.getAvailablePathForAttachment(file.name, sourcePath),
      );
      const separator = attachmentPath.lastIndexOf('/');
      if (separator >= 0) await this.ensureFolder(attachmentPath.slice(0, separator));
      await this.app.vault.createBinary(attachmentPath, await file.arrayBuffer());
      attachmentPaths.push(attachmentPath);
    }

    await this.app.vault.process(sourceFile, (markdown) => {
      try {
        return replaceShotImageById(markdown, shotId, attachmentPaths);
      } catch (_error) {
        try {
          return replaceShotImageAtLine(markdown, lineStart, attachmentPaths);
        } catch (_lineError) {
          return replaceShotImageAtIndex(markdown, calloutIndex, attachmentPaths);
        }
      }
    });

    new Notice(`已插入 ${attachmentPaths.length} 张 Deck 原图`);
  }

  async mergeCapture(html) {
    const shot = parseShotDeckHtml(html);
    await this.ensureFolder(this.libraryFolder);
    const filename = filmFileName(shot.film, shot.year);
    const targetPath = normalizePath(`${this.libraryFolder}/${filename}`);
    const target = this.app.vault.getAbstractFileByPath(targetPath);

    if (target && !(target instanceof TFile)) {
      throw new Error(`目标路径不是 Markdown 文件：${targetPath}`);
    }

    const existing = target ? await this.app.vault.read(target) : '';
    const result = mergeShotIntoDocument(existing, shot);

    if (!result.duplicate) {
      if (target) await this.app.vault.modify(target, result.markdown);
      else await this.app.vault.create(targetPath, result.markdown);
    }

    return { ...result, targetPath, shotId: shot.shotId };
  }

  async processInbox(showEmptyNotice = false) {
    if (this.processing) return;
    const inbox = this.app.vault.getAbstractFileByPath(this.inboxPath);
    if (!(inbox instanceof TFile)) return;

    this.processing = true;
    try {
      const content = await this.app.vault.read(inbox);
      const result = await processInboxContent(content, (html) => this.mergeCapture(html));

      if (result.remaining !== content) {
        await this.app.vault.modify(inbox, result.remaining.replace(/\n{4,}/g, '\n\n\n'));
      }

      if (result.processed.length > 0) {
        const created = result.processed.filter((item) => item.value.created).length;
        const appended = result.processed.filter((item) => !item.value.created && !item.value.duplicate).length;
        const duplicate = result.processed.filter((item) => item.value.duplicate).length;
        new Notice(`ShotDeck：新建 ${created}，追加 ${appended}，跳过重复 ${duplicate}`);

        const activeFile = this.app.workspace.getActiveFile();
        const targetPath = latestProcessedTargetPath(result.processed);
        const targetFile = targetPath
          ? this.app.vault.getAbstractFileByPath(targetPath)
          : null;
        if (activeFile?.path === this.inboxPath && targetFile instanceof TFile) {
          await this.app.workspace.getLeaf(false).openFile(targetFile);
        }
      } else if (showEmptyNotice && result.errors.length === 0) {
        new Notice('ShotDeck Inbox 中没有待处理镜头');
      }

      if (result.errors.length > 0) {
        console.error('ShotDeck Capture errors', result.errors);
        new Notice(`ShotDeck：${result.errors.length} 条解析失败，原始内容已保留在 Inbox`);
      }
    } catch (error) {
      console.error('ShotDeck Capture failed', error);
      new Notice(`ShotDeck 处理失败：${error.message}`);
    } finally {
      this.processing = false;
    }
  }
}

class ImageLightboxModal extends Modal {
  constructor(app, { items, index } = {}) {
    super(app);
    this.galleryState = createGalleryViewState(items, index);
    this.items = this.galleryState.items;
    this.index = this.galleryState.index;
    this.cleanup = [];
    this.wheelTimer = null;
  }

  onOpen() {
    this.modalEl.addClass('shotdeck-lightbox-modal');
    this.contentEl.empty();
    this.contentEl.addClass('shotdeck-lightbox-content');

    const stage = this.contentEl.createDiv({ cls: 'shotdeck-lightbox-stage' });
    const image = stage.createEl('img', {
      cls: 'shotdeck-lightbox-image',
      attr: {
        src: '',
        alt: '',
        draggable: 'false',
      },
    });
    const closeButton = stage.createEl('button', {
      cls: 'shotdeck-lightbox-close',
      text: '×',
      attr: { 'aria-label': '关闭图片查看器' },
    });
    const zoomLabel = stage.createDiv({ cls: 'shotdeck-lightbox-zoom', text: '100%' });
    const help = stage.createDiv({
      cls: 'shotdeck-lightbox-help',
      text: '多图：滚轮切换，Ctrl/Cmd + 滚轮缩放 · 单图：滚轮缩放 · 拖动查看 · 双击复位 · Esc 关闭',
    });

    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let dragging = false;
    let pointerId = null;
    let lastX = 0;
    let lastY = 0;

    const renderTransform = () => {
      image.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${scale})`;
      zoomLabel.setText(`${Math.round(scale * 100)}%`);
      stage.toggleClass('is-dragging', dragging);
    };
    const reset = () => {
      scale = 1;
      offsetX = 0;
      offsetY = 0;
      renderTransform();
    };
    const listen = (element, type, handler, options) => {
      element.addEventListener(type, handler, options);
      this.cleanup.push(() => element.removeEventListener(type, handler, options));
    };

    const updateImage = (state = createGalleryViewState(this.items, this.index)) => {
      this.galleryState = state;
      this.index = state.index;
      image.src = state.source;
      image.alt = state.altText;
      scale = state.scale;
      offsetX = state.offsetX;
      offsetY = state.offsetY;
      renderTransform();
      counter?.setText(state.counter);
      for (const thumbnail of thumbnails) {
        thumbnail.toggleClass('is-active', Number(thumbnail.dataset.index) === this.index);
      }
    };
    const navigate = (delta) => {
      updateImage(moveGalleryViewState(this.galleryState, delta));
    };

    let counter = null;
    const thumbnails = [];
    if (this.items.length > 1) {
      const previousButton = stage.createEl('button', {
        cls: 'shotdeck-lightbox-nav shotdeck-lightbox-nav-previous',
        text: '‹',
        attr: { 'aria-label': '上一张图片' },
      });
      const nextButton = stage.createEl('button', {
        cls: 'shotdeck-lightbox-nav shotdeck-lightbox-nav-next',
        text: '›',
        attr: { 'aria-label': '下一张图片' },
      });
      counter = stage.createDiv({ cls: 'shotdeck-lightbox-counter' });
      const filmstrip = this.contentEl.createDiv({ cls: 'shotdeck-lightbox-filmstrip' });
      this.items.forEach((item, itemIndex) => {
        const thumbnail = filmstrip.createEl('button', {
          cls: 'shotdeck-lightbox-thumbnail',
          attr: { type: 'button', 'aria-label': `查看第 ${itemIndex + 1} 张图片` },
        });
        thumbnail.dataset.index = String(itemIndex);
        thumbnail.createEl('img', { attr: { src: item.source, alt: item.altText } });
        thumbnails.push(thumbnail);
        listen(thumbnail, 'click', () => {
          const targetIndex = galleryThumbnailIndex(itemIndex, this.items.length);
          if (targetIndex !== null) updateImage(createGalleryViewState(this.items, targetIndex));
        });
      });
      listen(previousButton, 'click', (event) => {
        event.stopPropagation();
        navigate(galleryButtonDelta('previous'));
      });
      listen(nextButton, 'click', (event) => {
        event.stopPropagation();
        navigate(galleryButtonDelta('next'));
      });
    }

    listen(stage, 'wheel', (event) => {
      event.preventDefault();
      const action = galleryWheelAction(event);
      if (this.items.length > 1 && action.type === 'navigate') {
        if (this.wheelTimer) return;
        navigate(action.delta);
        this.wheelTimer = window.setTimeout(() => { this.wheelTimer = null; }, 120);
        return;
      }
      if (action.type === 'none') return;
      const factor = action.delta < 0 ? 1.18 : 1 / 1.18;
      scale = Math.min(8, Math.max(0.25, scale * factor));
      if (scale <= 1) {
        offsetX = 0;
        offsetY = 0;
      }
      renderTransform();
    }, { passive: false });

    listen(image, 'pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragging = true;
      pointerId = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      image.setPointerCapture?.(pointerId);
      renderTransform();
    });
    listen(image, 'pointermove', (event) => {
      if (!dragging || event.pointerId !== pointerId) return;
      offsetX += event.clientX - lastX;
      offsetY += event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      renderTransform();
    });
    const stopDragging = (event) => {
      if (!dragging || (pointerId !== null && event.pointerId !== pointerId)) return;
      dragging = false;
      image.releasePointerCapture?.(pointerId);
      pointerId = null;
      renderTransform();
    };
    listen(image, 'pointerup', stopDragging);
    listen(image, 'pointercancel', stopDragging);
    listen(image, 'dblclick', (event) => {
      event.preventDefault();
      reset();
    });
    listen(image, 'click', (event) => event.stopPropagation());
    listen(stage, 'click', (event) => {
      if (event.target === stage) this.close();
    });
    listen(closeButton, 'click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    });

    listen(document, 'keydown', (event) => {
      const delta = galleryKeyboardDelta(event.key);
      if (delta && this.items.length > 1) {
        event.preventDefault();
        navigate(delta);
      }
    });

    updateImage(this.galleryState);
  }

  onClose() {
    if (this.wheelTimer) window.clearTimeout(this.wheelTimer);
    for (const dispose of this.cleanup.splice(0)) dispose();
    this.contentEl.empty();
  }
}

class ShotDeckImageDropChild extends MarkdownRenderChild {
  constructor(callout, plugin, sourcePath, shotId, lineStart) {
    super(callout);
    this.callout = callout;
    this.plugin = plugin;
    this.sourcePath = sourcePath;
    this.shotId = shotId;
    this.lineStart = lineStart;
  }

  onload() {
    this.callout.classList.add('is-shotdeck-drop-ready');
    this.register(() => {
      this.callout.classList.remove('is-shotdeck-drop-ready', 'is-shotdeck-drag-over');
      delete this.callout.dataset.shotdeckDropReady;
    });

    const captureDrop = (event) => {
      if (!this.callout.contains(event.target)) return false;
      if (!event.dataTransfer?.types?.includes('Files')) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      return true;
    };

    const allowDrop = (event) => {
      if (!captureDrop(event)) return;
      event.dataTransfer.dropEffect = 'copy';
      this.callout.classList.add('is-shotdeck-drag-over');
    };

    this.registerDomEvent(window, 'dragenter', allowDrop, { capture: true });
    this.registerDomEvent(window, 'dragover', allowDrop, { capture: true });
    this.registerDomEvent(window, 'dragleave', (event) => {
      if (!this.callout.contains(event.target)) return;
      if (event.relatedTarget && this.callout.contains(event.relatedTarget)) return;
      this.callout.classList.remove('is-shotdeck-drag-over');
    }, { capture: true });
    this.registerDomEvent(window, 'drop', async (event) => {
      if (!captureDrop(event)) return;
      this.callout.classList.remove('is-shotdeck-drag-over');

      const root = this.callout.closest('.markdown-preview-view') || this.callout.ownerDocument;
      const callouts = Array.from(
        root.querySelectorAll('.callout[data-callout="shotdeck-image"]'),
      );
      const calloutIndex = callouts.indexOf(this.callout);

      try {
        await this.plugin.importDroppedImages(
          event.dataTransfer?.files,
          this.sourcePath,
          this.shotId,
          this.lineStart,
          calloutIndex,
        );
      } catch (error) {
        console.error('ShotDeck image drop failed', error);
        new Notice(`图片插入失败：${error.message}`);
      }
    }, { capture: true });
  }
}

class ShotDeckCaptureSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h2', { text: 'ShotDeck Capture' });
    containerEl.createEl('p', {
      text: 'Web Clipper 先把原始镜头送入 Inbox，本插件再将同一影片的镜头合并到同一篇笔记。',
    });

    new Setting(containerEl)
      .setName('Inbox 笔记')
      .setDesc('Web Clipper 固定追加到这里。')
      .addText((text) => text
        .setValue(this.plugin.settings.inboxPath)
        .onChange(async (value) => {
          this.plugin.settings.inboxPath = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('影片素材文件夹')
      .setDesc('每部影片生成一篇 Markdown 笔记。')
      .addText((text) => text
        .setValue(this.plugin.settings.libraryFolder)
        .onChange(async (value) => {
          this.plugin.settings.libraryFolder = value.trim();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('点击图片全屏查看')
      .setDesc('适用于 ShotDeck 镜头图、普通笔记内嵌图，以及直接打开的 PNG/JPG。')
      .addToggle((toggle) => toggle
        .setValue(this.plugin.settings.enableImageLightbox)
        .onChange(async (value) => {
          this.plugin.settings.enableImageLightbox = value;
          await this.plugin.saveSettings();
        }));
  }
}

module.exports = ShotDeckCapturePlugin;
