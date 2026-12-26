# 组合组件

每张 ui 卡提供 title、fallback、blocks，可加 reset（显示恢复按钮）。fallback 应直接陈述关键结果或初始状态，脚本不可用时仍可读。多卡配合使用外层 cards，允许与 steps / form / compare 混用。超过六卡时优先减少非必要的信息。

## 选示例

| 要解决的问题 | 起点 |
| --- | --- |
| 数量、价格、运费、实时总价与柱形图 | [试算](../examples/cost.json) |
| 预算筛选、候选清单、只看差异、标出首选 | [对比多款手机](../examples/shortlist.json) |
| 比较通勤方案的时间与费用，横坐标不等距 | [数值散点图](../examples/scatter.json) |
| 日期、复习计划、测验、进度、计时、两卡共享时长 | [复习](../examples/review.json) |
| 改系数，观察两条曲线和参考带 | [函数](../examples/function.json) |
| 切换选项，改变节点和连线 | [网络](../examples/network.json) |
| 来源轮播和可编辑笔记 | [资料](../examples/resources.json) |

每块必须提供 kind、label。可用 when 表达式控制显示。所有输入块用唯一的 ASCII 标识 id，首字符是字母，其余可用字母、数字和下划线。保留 x、constructor、prototype。每个 id 在同一片段中只定义一次，其他卡可读。恢复初始状态只重置所属卡的输入和计时，草稿里已经加入的决定要显式更新或撤回。

## 控件和显示

| kind | 附加字段及行为 |
| --- | --- |
| grid / row / stack / details | children 数组。分别自动分列、换行排列、纵向排列或收起详情 |
| number / range | min、max、step、value 为有限数，须对齐步长。可写 unit |
| text / textarea / date | 可选 value 和 required。日期格式 YYYY-MM-DD。文本按纯文本处理，禁止敏感数据 |
| radio / select / tabs | options 字符串数组，可选 value。未选时不能加入指令 |
| check | 单个布尔 value，默认 false |
| tasks | options 复选清单。引用返回已选字符串数组 |
| quiz | options、answer、explain，选后给出反馈。答案随片段分发，适合练习 |
| value / badge / note / progress | expr 和可选 unit。progress 还要给正数 max。value 和 progress 加入决策摘要 |
| table | columns 字符串数组，rows 为同行宽的表达式矩阵 |
| matrix | 带搜索、排序和选择的多指标表，用 id 把选择交给同一片段中的其他块 |
| timer / clock | timer 需要 seconds（1—86400），显式点击启动。clock 显示设备当前时间 |
| rich | parts 为 style、text 对象数组。style 支持 span、strong、em、del、li、code、h3、hr、icon、hint。icon 只写宿主 Lucide 名称。hr 忽略 text |
| deck | items 每项含 title 问题和 detail 答案。支持翻面、上一张和下一张 |
| catalog / gallery / sources | 参照[扩展与资料规则](extensions.md) |

## 候选清单

将下面的块放入 ui 的 blocks 即可试选。示例为虚构数据。若要把选择加入草稿，在最外层写 followUp。

```json
{
  "kind": "matrix", "id": "routes", "label": "出行方案", "limit": 2,
  "columns": [{"label": "单程费用", "unit": " 元"}, {"label": "用时", "unit": " 分钟"}],
  "axes": [0, 1],
  "rows": [
    {"key": "walk", "label": "步行", "tags": ["户外"], "values": [0, 42]},
    {"key": "bus", "label": "公交", "tags": ["公共交通"], "values": [2, 31]},
    {"key": "rail", "label": "地铁", "tags": ["公共交通"], "values": [4, 23]}
  ]
}
```

- 每张表有 1–8 个不同指标、2–48 个候选，每页 6 项。每行 key 稳定且唯一，label 也要唯一。values 要与列一一对应，可用常量或表达式。数字与单位分开写。缺项写 `null`，按未知值显示，排序时放在末尾。「只看差异」仅隐藏全部已知且相等的行。
- 每行可附 tags、detail、source、url、asOf。网址和采集时间需要 source。真实数据和来源按[资料规则](extensions.md)核验。可以省略 axes。提供时填两个不同的从零起算的列号，分别对应横、纵坐标。缺失坐标的候选仍可在列表中选取。
- 用行内 `"when": ["<=", 2799, "$budget"]` 绑定已定义的预算字段。超出条件的旧选择会保留并提示，在调整条件或移除该项前，无法将该卡加入或更新到草稿。搜索和标签只改变当前视图。试选过程不改动已写入的草稿。
- limit 为 1–4，默认 3。设为 1 时点选新项会替换上一项。选够两项可并排对比、指定首选，点同一首选可取消。`"$routes"` 返回按选择顺序排列的名称数组，`["count","$routes"]` 可用于显示数量。指定首选只改变决定文本，不打乱数组。搜索词、标签、排序和资料链接不会随决定加入草稿。

## 表达式

用 JSON 数字、布尔或字符串表示常量。以 $ 开头的字符串读取字段，例 `"$qty"`。数组第一个元素是运算符，其余是参数。没有动态代码、网络、文件或工具调用。空值和无效计算不会生成数值结论。选择文本做条件时注意字符串严格相等。

- 一元支持 not、neg、sin、cos、abs、sqrt、round、count。三角函数以弧度计。
- 二元支持 +、-、*、/、pow、min、max、==、>、<、>=、<=、and、or。
- 三元示例 `["if","$rush",10,0]`。隐藏字段保留输入，算式中要显式判断条件。数值为 JS 浮点，显示最多五位小数，金额宜换算为整数分运算。
- 可组合使用 `["+",["*","$qty","$unitPrice"],["if","$rush",10,0]]`。

## 图表和示意图

plot 使用 mode（line、bar、scatter、pie）、labels（类别或等间距横轴）、series（每项有 label、values，对应等长表达式数组）。可加 unit、band 两个数的参考带，以及 focus 表达式指定从零开始的选中点。最多六序列，饼图最多六类一个序列。函数图可用 domain 两个端点替代 labels，各序列用 fn 替代 values，在 121 个等距点上读取 $x。不要跨不连续区间连线。

数值散点图用 `"mode":"scatter"`，同时给出 xLabel（含横轴单位）、xValues（与 labels 等长的数值表达式数组），用 labels 标记每个点。各序列共享这些横坐标。最多 80 个横坐标，不能同时写 domain。点一下可锁定查看，重叠点可用「上一点」「下一点」切换。坐标可为零，其余数值的绝对值需在 1e-12 到 1e15 之间。置信区间、复杂轴或高密数据按 visualize 的图表指南单独作图。

graph 使用 nodes 数组，每项 name 简短，x、y 在 0 至 1 间，active 可为条件表达式。edges 每条为 [起点索引, 终点索引, 可选显示条件]，从零编号。节点位置由作者给定，窄屏下也要为连线和名称留空间。复杂拓扑或特殊绘图改用专用图解。
