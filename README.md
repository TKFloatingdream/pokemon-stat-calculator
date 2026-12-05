# 宝可梦能力值计算器

用浏览器打开 `dist/index.html` 即可使用。图鉴、公式和部分立绘随网页提供，其余立绘联网时从 PokeAPI 图片库加载。

- 展开搜索框可浏览图鉴，输入简体或繁体中文、英文名或全国图鉴编号可筛选。选中结果后会跳转到对应详情页。对战热门入口参考 [Smogon 2026 年 11 月第九世代 OU 使用率](https://www.smogon.com/stats/2026-11/gen9ou-1695.txt)。
- 输入等级、性格、六项个体值与努力值。个体值为 0–31，单项努力值为 0–252，总努力值上限为 510。
- 选择特性、道具和异常状态，再对照“能力值”和“对战值”两列。打开怪力，选择毅力和剧毒宝珠即可查看宝珠在回合结束触发后对攻击的影响。

能力值按第九世代主系列规则计算。对战修正覆盖页面列出的道具、异常状态和相关特性。天气、场地、能力阶级与具体招式伤害属于其他计算场景。往作道具和形态可用于查阅与计算，实际可用性依游戏版本而定。

图鉴包含全国图鉴 #0001–#1025 及有独立种族值记录的形态。更新图鉴时，将 [PokeAPI CSV](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) 文件保存到一个目录，再运行 `node scripts/build-pokedex.mjs <CSV目录>`。图片来自 [PokeAPI Sprites](https://github.com/PokeAPI/sprites)，计算规则参考 [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) 和 [Smogon Damage Calculator](https://github.com/smogon/damage-calc)。
