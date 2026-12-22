# 组合组件

每张 ui 卡提供 title、fallback、blocks，可加 reset（显示恢复按钮）。fallback 应直接陈述关键结果或初始状态，脚本不可用时仍可读。多卡配合使用外层 cards，允许与 steps / form / compare 混用。超过六卡时优先减少非必要的信息。

## 选示例

| 要解决的问题 | 起点 |
| --- | --- |
| 数量、价格、运费、实时总价与柱形图 | [试算](../examples/cost.json) |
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
| timer / clock | timer 需要 seconds（1—86400），显式点击启动。clock 显示设备当前时间 |
| rich | parts 为 style、text 对象数组。style 支持 span、strong、em、del、li、code、h3、hr、icon、hint。icon 只写宿主 Lucide 名称。hr 忽略 text |
| deck | items 每项含 title 问题和 detail 答案。支持翻面、上一张和下一张 |
| catalog / gallery / sources | 参照[扩展与资料规则](extensions.md) |

## 表达式

用 JSON 数字、布尔或字符串表示常量。以 $ 开头的字符串读取字段，例 `"$qty"`。数组第一个元素是运算符，其余是参数。没有动态代码、网络、文件或工具调用。空值和无效计算不会生成数值结论。选择文本做条件时注意字符串严格相等。

- 一元支持 not、neg、sin、cos、abs、sqrt、round、count。三角函数以弧度计。
- 二元支持 +、-、*、/、pow、min、max、==、>、<、>=、<=、and、or。
- 三元示例 `["if","$rush",10,0]`。隐藏字段保留输入，算式中要显式判断条件。数值为 JS 浮点，显示最多五位小数，金额宜换算为整数分运算。
- 可组合使用 `["+",["*","$qty","$unitPrice"],["if","$rush",10,0]]`。

## 图表和示意图

plot 使用 mode（line、bar、scatter、pie）、labels（类别或等间距横轴）、series（每项有 label、values，对应等长表达式数组）。可加 unit、band 两个数的参考带，以及 focus 表达式指定从零开始的选中点。最多六序列，饼图最多六类一个序列。函数图可用 domain 两个端点替代 labels，各序列用 fn 替代 values，在 121 个等距点上读取 $x。不要跨不连续区间连线。不等距散点、置信区间、复杂轴或高密数据按 visualize 的图表指南单独作图。

graph 使用 nodes 数组，每项 name 简短，x、y 在 0 至 1 间，active 可为条件表达式。edges 每条为 [起点索引, 终点索引, 可选显示条件]，从零编号。节点位置由作者给定，窄屏下也要为连线和名称留空间。复杂拓扑或特殊绘图改用专用图解。
