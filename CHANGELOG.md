# 更新日志

本文件记录 Jxh Manager 前端的版本变化。

## [v0.4-beta] - 2026-08-14

变更范围：[v0.3.5-beta...v0.4-beta](https://github.com/Fridaysheep/Jxh-Manager/compare/v0.3.5-beta...v0.4-beta)

### 新增

- 在全局设置中新增“私聊关键词回复”开关，可独立控制是否对用户私聊触发知识库关键词回复。

### 变更

- 扩展全局设置管理 API，增加私聊设置字段，并同步更新 OpenAPI 文档和 TypeScript 类型定义。
- 在全局设置页面展示私聊关键词回复状态，并将该设置纳入变更计数和保存流程。

## [v0.3-beta] - 2026-08-08

变更范围：[v0.2-beta...v0.3-beta](https://github.com/Fridayssheep/Jxh-Manager/compare/v0.2-beta...v0.3-beta)

### 新增

- 新增“审批规则与证据”管理页，支持维护专业代码样本、重建审批证据以及导入录取名单。
- 在入群申请详情中展示自动审批过程、学号校验结果和命中的规则证据。
- 新增批量群公告工作流，可一次选择最多 50 个目标群、编辑最长 5000 字的公告，并查看每个群的发布结果。
- 新增可搜索、支持全选可用项的多选组件，用于批量选择公告目标群。
- 登录成功或失败后，账号与密码输入框分别显示绿色或红色的横向填充反馈；登录成功后增加主题色全屏过渡动画。

### 变更

- 简化知识库页面的筛选条件，保留关键词检索和分页浏览，减少前后端筛选语义不一致。
- 更新管理 API 契约与生成类型，覆盖审批规则、证据数据和批量群公告接口。
- 优化部分页面文案、表单状态和前端图标使用。

### 修复

- 修复自动审批规则页面入口缺失的问题。

### 移除

- 移除仓库中的 Vitest、Playwright 测试文件及测试配置。

[v0.3-beta]: https://github.com/Fridayssheep/Jxh-Manager/releases/tag/v0.3-beta
[v0.4-beta]: https://github.com/Fridayssheep/Jxh-Manager/releases/tag/v0.4-beta
