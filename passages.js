// Public study notes and independently rewritten examples only. Stable order for saved answers.
const BirdWords = [
 {
  "word": "cue",
  "pos": "n.",
  "zh": "线索，提示，信号",
  "form": "cues",
  "src": "A1",
  "page": "244",
  "topic": "线索与地标",
  "collocation": "environmental cues",
  "note": "常和 use、rely on 连用。H 段与第 3 题都强调多种线索配合。",
  "en": "A river can give a migrating bird a useful cue about its direction.",
  "cn": "河流能给候鸟提供判断方向的线索。",
  "token": "cue",
  "meanings": [
   "暗示"
  ],
  "pair": {
   "base": "cue",
   "links": [
    [
     "clue",
     "线索"
    ],
    [
     "hint",
     "提示"
    ],
    [
     "key",
     "关键"
    ],
    [
     "signal",
     "信号"
    ]
   ],
   "tip": "clue、hint 强调提示作用。key 偏重解决问题的关键，signal 可指触发反应的信号。"
  }
 },
 {
  "word": "landmark",
  "pos": "n.",
  "zh": "地标，地面参照物",
  "form": "Landmarks",
  "src": "B1",
  "page": "244",
  "topic": "线索与地标",
  "collocation": "use a landmark",
  "note": "已去过某地，地标才有助于导航。",
  "en": "A bird may recognise a bend in a river as a familiar landmark.",
  "cn": "鸟可能把河流的一个转弯处认作熟悉的地标。",
  "token": "landmark",
  "meanings": [
   "标志性建筑"
  ]
 },
 {
  "word": "flux",
  "pos": "n.",
  "zh": "磁通量，通量",
  "form": "flux",
  "src": "A2",
  "page": "244",
  "topic": "线索与地标",
  "collocation": "magnetic flux",
  "note": "在磁场语境里，lines of flux 指磁力线。",
  "en": "The diagram shows lines of magnetic flux around the Earth.",
  "cn": "示意图标出了环绕地球的磁力线。",
  "token": "flux",
  "meanings": [
   "磁通"
  ]
 },
 {
  "word": "celestial",
  "pos": "adj.",
  "zh": "天体的，天空的",
  "form": "celestial",
  "src": "A2",
  "page": "244",
  "topic": "线索与地标",
  "collocation": "celestial cues",
  "note": "celestial sphere 是天球，celestial cues 包括太阳和星星。",
  "en": "Birds lose access to some celestial cues when clouds cover the stars.",
  "cn": "云遮住星星时，鸟类就失去了一些天体线索。",
  "token": "celestial",
  "meanings": [
   "天上的",
   "天的"
  ]
 },
 {
  "word": "arch over",
  "pos": "v.",
  "zh": "呈弧形横跨，拱形覆盖，笼罩在……上方",
  "form": "arching over",
  "src": "A2",
  "page": "244",
  "topic": "线索与地标",
  "collocation": "arch over the Earth",
  "note": "arch 是动词，文中用现在分词修饰天球。",
  "en": "To an observer on the ground, the sky seems to arch over the landscape.",
  "cn": "站在地面上看，天空仿佛呈拱形笼罩着大地。",
  "token": "arch over",
  "meanings": [
   "拱形横跨",
   "拱悬于……之上",
   "拱悬于",
   "横跨",
   "笼罩",
   "覆盖"
  ]
 },
 {
  "word": "odour",
  "pos": "n.",
  "zh": "气味，气息",
  "form": "odours",
  "src": "A2",
  "page": "244",
  "topic": "线索与地标",
  "collocation": "detect an odour",
  "note": "英式 odour 与美式 odor 同义，复数分别是 odours 和 odors。",
  "en": "A homing pigeon can distinguish one odour from another.",
  "cn": "信鸽能够辨别不同的气味。",
  "token": "odour",
  "meanings": [
   "味道",
   "气味儿"
  ],
  "variants": [
   "odor"
  ]
 },
 {
  "word": "crane",
  "pos": "n.",
  "zh": "鹤",
  "form": "cranes",
  "src": "B2",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "a flock of cranes",
  "note": "这里是迁徙的鸟。工程语境中 crane 也可指起重机。",
  "en": "A young crane may follow its parents on its first migration.",
  "cn": "幼鹤第一次迁徙时可能会跟着亲鸟。",
  "token": "crane"
 },
 {
  "word": "swan",
  "pos": "n.",
  "zh": "天鹅",
  "form": "swans",
  "src": "B2",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "a family of swans",
  "note": "与鹤和雁并列，均以家庭为单位迁徙。",
  "en": "A young swan can learn the route by flying with older birds.",
  "cn": "幼天鹅可以跟着成年鸟飞行，学会迁徙路线。",
  "token": "swan"
 },
 {
  "word": "geese",
  "pos": "n. pl.",
  "zh": "雁，野鹅，鹅",
  "form": "geese",
  "src": "B2",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "a flock of geese",
  "note": "单数 goose，复数 geese。这里说的是一起迁徙的雁。",
  "en": "Young geese can learn where to fly by following their parents.",
  "cn": "幼雁可以跟着亲鸟学习往哪里飞。",
  "token": "geese",
  "meanings": [
   "雁群",
   "大雁",
   "鹅群"
  ]
 },
 {
  "word": "crosswind",
  "pos": "n.",
  "zh": "侧风，横风",
  "form": "crosswind",
  "src": "B3",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "a strong crosswind",
  "note": "与顺风 tailwind 和逆风 headwind 对照。",
  "en": "A strong crosswind can carry a flock away from its intended route.",
  "cn": "强劲的侧风会把鸟群吹离预定航线。",
  "token": "crosswind"
 },
 {
  "word": "jut",
  "pos": "v.",
  "zh": "突出，伸出，伸入",
  "form": "jutting",
  "src": "B4",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "jut into a lake",
  "note": "jut into 指从岸边突出并伸入水面。注意 jutting 双写 t。",
  "en": "Some narrow strips of land jut out into the lake.",
  "cn": "几条狭长的陆地伸入湖中。",
  "token": "jut",
  "meanings": [
   "伸出去"
  ]
 },
 {
  "word": "mecca",
  "pos": "n.",
  "zh": "胜地，令人向往的地方，圣地",
  "form": "meccas",
  "src": "B4",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "a mecca for birdwatchers",
  "note": "小写时常指某类爱好者向往的地方。大写 Mecca 是地名麦加。",
  "en": "The peninsula becomes a mecca for birdwatchers each spring.",
  "cn": "每年春天，这个半岛都成为观鸟胜地。",
  "token": "mecca",
  "meanings": [
   "圣地",
   "热门去处"
  ]
 },
 {
  "word": "peninsula",
  "pos": "n.",
  "zh": "半岛",
  "form": "peninsulas",
  "src": "B4",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "the tip of a peninsula",
  "note": "三面环水，仍有一面与陆地相连。",
  "en": "Migrating birds can use the tip of a peninsula to check their position.",
  "cn": "候鸟可以利用半岛尖端来确认位置。",
  "token": "peninsula"
 },
 {
  "word": "Appalachians",
  "pos": "n.",
  "zh": "阿巴拉契亚山脉，阿巴拉契亚山",
  "form": "Appalachians",
  "src": "B5",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "the ridges of the Appalachians",
  "note": "山脉名常与 the 连用，也说 the Appalachian Mountains。",
  "en": "Hawks can find rising air along the ridges of the Appalachians.",
  "cn": "鹰能沿阿巴拉契亚山脉的山脊找到上升气流。",
  "token": "Appalachians",
  "variants": [
   "the Appalachians",
   "Appalachian Mountains",
   "the Appalachian Mountains"
  ]
 },
 {
  "word": "topographic",
  "pos": "adj.",
  "zh": "地形的，地貌的，地形学的",
  "form": "topographic",
  "src": "B5",
  "page": "244",
  "topic": "迁徙与地形",
  "collocation": "topographic features",
  "note": "与 terrain 联系记，重点是地表的形状与起伏。",
  "en": "Ridges and valleys are topographic features that can affect a bird’s flight.",
  "cn": "山脊和山谷是可能影响鸟类飞行的地形特征。",
  "token": "topographic"
 },
 {
  "word": "starling",
  "pos": "n.",
  "zh": "椋鸟，欧椋鸟",
  "form": "Starlings",
  "src": "C1",
  "page": "244–245",
  "topic": "太阳定向",
  "collocation": "a European starling",
  "note": "European Starling 在这里指欧洲椋鸟。注意它与其他鸟名在文中的并列关系。",
  "en": "In one experiment, a starling used the position of the sun to choose a direction.",
  "cn": "一项实验中，一只椋鸟借助太阳的位置选择方向。",
  "token": "starling",
  "meanings": [
   "紫翅椋鸟",
   "欧洲椋鸟"
  ]
 },
 {
  "word": "corresponding",
  "pos": "adj.",
  "zh": "相应的，对应的，相符的",
  "form": "corresponding",
  "src": "C1",
  "page": "244–245",
  "topic": "太阳定向",
  "collocation": "a corresponding shift",
  "note": "先变的是太阳映像的位置，随之变化的是鸟的朝向。",
  "en": "A shift in the apparent position of the sun produced a corresponding change in the bird’s heading.",
  "cn": "太阳视位置的改变引起了鸟飞行方向的相应变化。",
  "token": "corresponding",
  "meanings": [
   "相当的",
   "相对应的"
  ]
 },
 {
  "word": "traverse",
  "pos": "v.",
  "zh": "横穿，穿过，横越，横跨",
  "form": "traversed",
  "src": "C2",
  "page": "245",
  "topic": "太阳定向",
  "collocation": "traverse the sky",
  "note": "文中形容太阳在天空中自东向西移动。",
  "en": "As the sun traverses the sky, birds adjust for its changing position.",
  "cn": "当太阳横越天空时，鸟类会对太阳位置的改变作出调整。",
  "token": "traverses"
 },
 {
  "word": "secretion",
  "pos": "n.",
  "zh": "分泌，分泌物，分泌液",
  "form": "secretions",
  "src": "C3",
  "page": "245",
  "topic": "太阳定向",
  "collocation": "melatonin secretion",
  "note": "分泌物用名词 secretion，表示腺体分泌某种物质时用动词 secrete。",
  "en": "The study linked melatonin secretion to the way birds respond to sunlight.",
  "cn": "这项研究把褪黑素分泌与鸟类对阳光的反应联系起来。",
  "token": "secretion",
  "pair": {
   "base": "secrete",
   "links": [
    [
     "discharge",
     "排出"
    ],
    [
     "excrete",
     "排泄"
    ],
    [
     "exude",
     "渗出"
    ],
    [
     "release",
     "释放"
    ]
   ],
   "tip": "secretion 是名词，动词是 secrete。腺体分泌常用 secrete，排出代谢废物用 excrete，release 范围更广。"
  }
 },
 {
  "word": "pineal",
  "pos": "adj.",
  "zh": "松果体的，松果腺的",
  "form": "pineal",
  "src": "C3",
  "page": "245",
  "topic": "太阳定向",
  "collocation": "pineal gland",
  "note": "pineal 修饰 gland，两个词连起来指松果体。",
  "en": "The pineal gland in a bird’s brain is sensitive to light.",
  "cn": "鸟脑中的松果体对光线敏感。",
  "token": "pineal",
  "meanings": [
   "松果腺的"
  ]
 },
 {
  "word": "gland",
  "pos": "n.",
  "zh": "腺，腺体",
  "form": "gland",
  "src": "C3",
  "page": "245",
  "topic": "太阳定向",
  "collocation": "a light-sensitive gland",
  "note": "腺体是结构，secretion 是分泌过程或分泌物。",
  "en": "A small gland in the bird’s brain releases melatonin.",
  "cn": "鸟脑内的一个小腺体会分泌褪黑素。",
  "token": "gland"
 },
 {
  "word": "penguin",
  "pos": "n.",
  "zh": "企鹅",
  "form": "penguins",
  "src": "C4",
  "page": "245",
  "topic": "太阳定向",
  "collocation": "a colony of penguins",
  "note": "文中举了企鹅等多种利用太阳定向的鸟。",
  "en": "Even a penguin can use the sun to work out which way to go.",
  "cn": "即使是企鹅，也能利用太阳来判断往哪里走。",
  "token": "penguin"
 },
 {
  "word": "waterfowl",
  "pos": "n.",
  "zh": "水鸟，水禽",
  "form": "waterfowl",
  "src": "C4",
  "page": "245",
  "topic": "太阳定向",
  "collocation": "migratory waterfowl",
  "note": "集合用法，常统称鸭、雁等水禽。",
  "en": "Some waterfowl use the position of the sun to guide them.",
  "cn": "有些水禽会利用太阳的位置来确定方向。",
  "token": "waterfowl"
 },
 {
  "word": "perch",
  "pos": "v.",
  "zh": "栖息，栖止，停栖",
  "form": "perching",
  "src": "C4",
  "page": "245",
  "topic": "太阳定向",
  "collocation": "perching birds",
  "note": "perch on a branch 指停在树枝上。perching birds 在文中指一类鸟。",
  "en": "Many perching birds can navigate by the sun.",
  "cn": "许多惯于停栖在枝头的鸟都能借助太阳导航。",
  "token": "perching"
 },
 {
  "word": "planetarium",
  "pos": "n.",
  "zh": "天文馆，天象厅",
  "form": "planetariums",
  "src": "D1",
  "page": "245",
  "topic": "星空与磁场",
  "collocation": "a planetarium sky",
  "note": "这里指可投影出模拟星空的场馆。",
  "en": "Researchers used a planetarium to control which stars the birds could see.",
  "cn": "研究人员用天文馆的投影控制鸟能看到哪些星星。",
  "token": "planetarium"
 },
 {
  "word": "analogous",
  "pos": "adj.",
  "zh": "类似的，相似的，可类比的",
  "form": "analogous",
  "src": "D2",
  "page": "245",
  "topic": "星空与磁场",
  "collocation": "be analogous to",
  "note": "用 to 引出比较对象，强调两个实验设计上的可比性。",
  "en": "The experiment with stars was analogous to an earlier study of the sun.",
  "cn": "这项星空实验与早先研究太阳的实验相似。",
  "token": "analogous"
 },
 {
  "word": "Polaris",
  "pos": "n.",
  "zh": "北极星",
  "form": "Polaris",
  "src": "D3",
  "page": "245",
  "topic": "星空与磁场",
  "collocation": "locate Polaris",
  "note": "专有名词。这里用它举例说明单颗星与整体星空图案的区别。",
  "en": "Could a bird find north if Polaris were hidden from view?",
  "cn": "如果看不见北极星，鸟还能找到北方吗？",
  "token": "Polaris"
 },
 {
  "word": "Orion",
  "pos": "n.",
  "zh": "猎户座",
  "form": "Orion",
  "src": "D4",
  "page": "245",
  "topic": "星空与磁场",
  "collocation": "a star in Orion",
  "note": "Orion 是星座，Betelgeuse 是其中的恒星参宿四。",
  "en": "In the projection, a star from Orion appeared at the north celestial pole.",
  "cn": "在投影中，猎户座的一颗星出现在北天极。",
  "token": "Orion"
 },
 {
  "word": "overcast",
  "pos": "adj.",
  "zh": "阴天的，阴沉的，多云的，阴的",
  "form": "overcast",
  "src": "E1",
  "page": "245",
  "topic": "星空与磁场",
  "collocation": "overcast skies",
  "note": "形容天空被云层覆盖。注意文中说此时仍能迁徙。",
  "en": "An overcast sky may hide the sun without stopping birds from migrating.",
  "cn": "阴沉的天空可能遮住太阳，却未必会阻止鸟类迁徙。",
  "token": "overcast"
 },
 {
  "word": "steppe",
  "pos": "n.",
  "zh": "干草原，大草原，草原",
  "form": "steppes",
  "src": "E2",
  "page": "245",
  "topic": "星空与磁场",
  "collocation": "the Asian steppe",
  "note": "这里指亚洲广阔、少树的草原。",
  "en": "Riders on the Asian steppe once used lodestones to find their way.",
  "cn": "亚洲草原上的骑手曾利用天然磁石辨别方向。",
  "token": "steppe",
  "meanings": [
   "干旱草原"
  ]
 },
 {
  "word": "devoid",
  "pos": "adj.",
  "zh": "完全缺乏的，毫无的，缺乏的",
  "form": "devoid",
  "src": "E3",
  "page": "245–246",
  "topic": "感官与归巢",
  "collocation": "be devoid of",
  "note": "后接 of 加名词，强调完全没有某物。",
  "en": "The test chamber was devoid of any other clues to direction.",
  "cn": "实验舱里完全没有其他可用来判断方向的线索。",
  "token": "devoid",
  "meanings": [
   "全无的",
   "缺乏",
   "没有",
   "缺少"
  ],
  "pair": {
   "base": "devoid",
   "links": [
    [
     "blank",
     "空白的"
    ],
    [
     "empty",
     "空的"
    ],
    [
     "vacant",
     "空置的"
    ],
    [
     "lack",
     "缺少"
    ]
   ],
   "tip": "be devoid of sth 可换成 lack sth。blank 常说纸面空白，empty 指没有内容，vacant 常形容座位或职位空缺。"
  }
 },
 {
  "word": "sensory",
  "pos": "adj.",
  "zh": "感觉的，感官的，感知的",
  "form": "sensory",
  "src": "F2",
  "page": "246",
  "topic": "感官与归巢",
  "collocation": "sensory receptors",
  "note": "sensory 描述感知功能。sensitive 则强调对某种刺激敏感。",
  "en": "Moving feathers send sensory information to the bird’s nervous system.",
  "cn": "羽毛的摆动会向鸟的神经系统传递感觉信息。",
  "token": "sensory",
  "meanings": [
   "感觉器官的"
  ]
 },
 {
  "word": "receptor",
  "pos": "n.",
  "zh": "感受器，受体，接收器",
  "form": "receptors",
  "src": "F2",
  "page": "246",
  "topic": "感官与归巢",
  "collocation": "a sensory receptor",
  "note": "文中指羽根附近感知刺激的结构。",
  "en": "A receptor near the base of a feather can detect movement.",
  "cn": "羽根附近的感受器能察觉运动。",
  "token": "receptor"
 },
 {
  "word": "augmented",
  "pos": "v. 过去分词",
  "zh": "增加，提高，增强",
  "form": "augmented",
  "src": "F1",
  "page": "246",
  "topic": "感官与归巢",
  "collocation": "be augmented by",
  "note": "原形 augment。这里是被动语态，增加的是对地速度。",
  "en": "A bird’s ground speed can be augmented by a tailwind.",
  "cn": "顺风可以提高鸟的对地飞行速度。",
  "token": "augmented",
  "meanings": [
   "增加的",
   "增强的",
   "被增加",
   "被增强",
   "提高的"
  ]
 },
 {
  "word": "gust",
  "pos": "n.",
  "zh": "阵风，一阵风",
  "form": "gusts",
  "src": "F2",
  "page": "246",
  "topic": "感官与归巢",
  "collocation": "a gust of wind",
  "note": "短时突然刮起的风，与表示盛行风的 prevailing wind 对照。",
  "en": "A sudden gust disturbed the feathers on the bird’s back.",
  "cn": "一阵突如其来的风吹动了鸟背上的羽毛。",
  "token": "gust"
 },
 {
  "word": "olfactory",
  "pos": "adj.",
  "zh": "嗅觉的，与嗅觉有关的",
  "form": "olfactory",
  "src": "G1",
  "page": "246",
  "topic": "感官与归巢",
  "collocation": "olfactory nerves",
  "note": "修饰名词，olfactory nerves 指嗅神经。",
  "en": "Damage to the olfactory nerves can make it harder for pigeons to find their way home.",
  "cn": "嗅神经受损会让鸽子更难找到回家的路。",
  "token": "olfactory",
  "meanings": [
   "嗅觉"
  ],
  "pair": {
   "base": "olfactory",
   "links": [
    [
     "odor",
     "气味"
    ],
    [
     "smell",
     "嗅觉"
    ]
   ],
   "tip": "olfactory 是形容词。odor 是名词，英式拼写 odour。the sense of smell 表示嗅觉。"
  }
 },
 {
  "word": "loft",
  "pos": "n.",
  "zh": "鸽舍，鸽棚，鸽房",
  "form": "loft",
  "src": "G1",
  "page": "246",
  "topic": "感官与归巢",
  "collocation": "return to the loft",
  "note": "loft 也可指阁楼。本文 home loft 是信鸽平时栖息的鸽舍。",
  "en": "Fewer pigeons found their way back to the loft after losing their sense of smell.",
  "cn": "失去嗅觉后，成功飞回鸽舍的鸽子变少了。",
  "token": "loft",
  "meanings": [
   "鸽笼"
  ]
 },
 {
  "word": "intact",
  "pos": "adj.",
  "zh": "完好的，完整的，未受损的，完好无损的",
  "form": "intact",
  "src": "G1",
  "page": "246",
  "topic": "感官与归巢",
  "collocation": "leave something intact",
  "note": "与 cut、severed 对照，强调实验中嗅神经未被切断。",
  "en": "The pigeons whose nerves remained intact were better at finding their way home.",
  "cn": "嗅神经保持完好的鸽子更善于找到回家的路。",
  "token": "intact",
  "meanings": [
   "完好",
   "完整",
   "无损"
  ],
  "pair": {
   "base": "intact",
   "links": [
    [
     "complete",
     "完整的"
    ],
    [
     "unchanged",
     "未改变的"
    ],
    [
     "uninjured",
     "未受伤的"
    ],
    [
     "untouched",
     "未动过的"
    ],
    [
     "whole",
     "整个的"
    ]
   ],
   "tip": "intact 强调未被损坏。uninjured 多用于人或动物，untouched 强调未被触碰，whole 和 complete 强调整体完整。"
  }
 }
];
