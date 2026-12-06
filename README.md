# 宝可梦能力值计算器

用浏览器打开 `dist/index.html` 即可使用。图鉴、公式和部分立绘随网页提供，其余立绘联网时从 PokeAPI 图片库加载。

![宝可梦能力值计算器网页截图，展示妙蛙种子的叶绿素在晴天生效，速度从 65 提升到 130](docs/screenshot.jpg)

- 展开搜索框可按全国图鉴编号浏览，输入简体或繁体中文、英文名或编号可筛选。选中结果后会跳转到对应详情页。
- 详情页的进化路线会连出每个阶段和分支，点击名称可跳转到对应宝可梦。悬停在图鉴的特性名称上，或在对战区选择特性，即可查看说明。
- 输入等级、性格、六项个体值与努力值。个体值为 0–31，单项努力值为 0–252，总努力值上限为 510。
- 选择特性、道具、异常状态和场上天气，再对照“面板能力值”和“对战能力值”两列。选择悠游自如和雨天可查看速度翻倍，选择岩石属性宝可梦和沙暴可查看特防加成。

能力值按第九世代主系列规则计算。对战修正覆盖页面列出的道具、异常状态、天气和相关特性。天气选项表示当前场上天气。场地、能力阶级与具体招式伤害属于其他计算场景。往作道具和形态可用于查阅与计算，实际可用性依游戏版本而定。

图鉴包含全国图鉴 #0001–#1025 及有独立种族值记录的形态。更新图鉴时，将 [PokeAPI CSV](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) 文件保存到一个目录，再运行 `node scripts/build-pokedex.mjs <CSV目录>`。图片来自 [PokeAPI Sprites](https://github.com/PokeAPI/sprites)，计算规则参考 [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) 和 [Smogon Damage Calculator](https://github.com/smogon/damage-calc)。
