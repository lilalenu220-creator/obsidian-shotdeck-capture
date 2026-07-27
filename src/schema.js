const FILM_FIELDS = [
  'Director',
  'Cinematographer',
  'Production Designer',
  'Costume Designer',
  'Editor',
  'Colorist',
  'Time Period',
  'Genre',
];

const CORE_FIELDS = [
  'Color',
  'Frame Size',
  'Lighting',
  'Composition',
  'Shot Type',
  'Lens Size',
  'Format',
  'Aspect Ratio',
];

const FULL_FIELDS = [
  'Actors',
  'Time / Space',
  'Camera',
  'Lens',
  'Lighting Type',
  'Location Type',
  'Set',
  'Story Location',
  'Filming Location',
  'VFX',
  'Film Stock / Resolution',
  'Original Aspect Ratio',
  'Optical Format',
];

const LABELS = {
  Tags: 'Tags / 标签',
  Genre: 'Genre / 类型',
  Director: 'Director / 导演',
  Cinematographer: 'Cinematographer / 摄影指导',
  'Production Designer': 'Production Designer / 美术指导',
  'Costume Designer': 'Costume Designer / 服装设计',
  Editor: 'Editor / 剪辑',
  Colorist: 'Colorist / 调色师',
  Actors: 'Actors / 演员',
  'Shot Time': 'Shot Time / 镜头时间码',
  'Time Period': 'Time Period / 故事年代',
  Color: 'Color / 色彩',
  'Aspect Ratio': 'Aspect Ratio / 画幅比',
  'Original Aspect Ratio': 'Original Aspect Ratio / 原始画幅比',
  'Optical Format': 'Optical Format / 光学格式',
  Format: 'Format / 拍摄介质',
  'Frame Size': 'Frame Size / 景别',
  'Shot Type': 'Shot Type / 镜头类型',
  'Lens Size': 'Lens Size / 焦段类型',
  Composition: 'Composition / 构图',
  Lighting: 'Lighting / 光线',
  'Lighting Type': 'Lighting Type / 光源类型',
  'Time / Space': 'Time / Space / 时空',
  VFX: 'VFX / 视觉特效',
  'Time of Day': 'Time of Day / 时段',
  'Interior/Exterior': 'Interior/Exterior / 内外景',
  'Location Type': 'Location Type / 场地类型',
  Set: 'Set / 场景',
  'Story Location': 'Story Location / 故事地点',
  'Filming Location': 'Filming Location / 拍摄地点',
  Camera: 'Camera / 摄影机',
  Lens: 'Lens / 镜头',
  'Film Stock / Resolution': 'Film Stock / Resolution / 胶片型号与分辨率',
  'Custom Field': 'Custom Field / 自定义字段',
};

function fieldLabel(field) {
  return LABELS[field] || `${field} / 附加参数`;
}

module.exports = {
  CORE_FIELDS,
  FILM_FIELDS,
  FULL_FIELDS,
  fieldLabel,
};
