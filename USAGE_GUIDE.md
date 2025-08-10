# 标书生成系统使用指南

## 🚀 快速开始

### 系统启动

1. **启动后端服务**
```bash
cd backend/tender-crew-ai
python main.py
```

2. **启动前端服务**
```bash
cd frontend
npm run dev
```

3. **访问系统**
- 前端界面：http://localhost:3000
- 后端API：http://localhost:8000
- API文档：http://localhost:8000/docs

## 📋 功能使用

### 方式一：分步骤流程（推荐）

这是最新优化的流程，支持用户确认大纲后再生成内容。

#### 步骤1：分析文档并生成大纲
```bash
curl -X POST "http://localhost:8000/api/stepwise-start" \
  -H "Content-Type: application/json" \
  -d '{
    "project_name": "测试项目",
    "dataset_id": "98b0d204727b11f0bf8eeed892cd7f54",
    "document_id": "6f831ff472e911f0900aeed892cd7f54"
  }'
```

**响应示例**：
```json
{
  "success": true,
  "result": "# 技术方案大纲\n\n## 1. 项目理解与技术响应...",
  "type": "stepwise_outline_ready",
  "project_name": "测试项目"
}
```

#### 步骤2：用户确认大纲后生成内容
```bash
curl -X POST "http://localhost:8000/api/stepwise-content" \
  -H "Content-Type: application/json" \
  -d '{
    "project_name": "测试项目",
    "outline": "# 技术方案大纲\n\n## 1. 项目理解与技术响应...",
    "settings": {
      "length": "medium",
      "quality": "expert"
    }
  }'
```

### 方式二：完整流水线

一次性完成所有步骤，适合自动化场景。

```bash
curl -X POST "http://localhost:8000/api/full-pipeline" \
  -H "Content-Type: application/json" \
  -d '{
    "project_name": "测试项目",
    "dataset_id": "98b0d204727b11f0bf8eeed892cd7f54",
    "document_id": "6f831ff472e911f0900aeed892cd7f54",
    "settings": {
      "length": "medium",
      "quality": "expert"
    }
  }'
```

### 方式三：单独功能调用

#### 仅分析文档
```bash
curl -X POST "http://localhost:8000/api/analyze" \
  -H "Content-Type: application/json" \
  -d '{
    "project_name": "测试项目",
    "dataset_id": "98b0d204727b11f0bf8eeed892cd7f54",
    "document_id": "6f831ff472e911f0900aeed892cd7f54"
  }'
```

#### 仅生成大纲
```bash
curl -X POST "http://localhost:8000/api/outline" \
  -H "Content-Type: application/json" \
  -d '{
    "project_name": "测试项目",
    "analysis_result": "前面分析的结果..."
  }'
```

#### 仅生成内容
```bash
curl -X POST "http://localhost:8000/api/content" \
  -H "Content-Type: application/json" \
  -d '{
    "project_name": "测试项目",
    "outline": "技术方案大纲...",
    "settings": {
      "length": "medium",
      "quality": "expert"
    }
  }'
```

## ⚙️ 参数说明

### GenerationSettings

| 参数 | 类型 | 可选值 | 说明 |
|------|------|--------|------|
| length | string | short, medium, medium-long, long, extra-long | 生成内容的篇幅 |
| quality | string | standard, expert | 生成质量等级 |

### 篇幅说明

- **short**: 简洁明了，重点突出核心要点
- **medium**: 详细完整，包含必要的说明和论证
- **medium-long**: 较为详细，包含充分的分析和论证
- **long**: 全面深入，包含详细的分析、论证和实施方案
- **extra-long**: 极其详细，包含全面的分析、深入的论证和完整的实施方案

### 质量等级说明

- **standard**: 标准写作，语言清晰规范，内容完整
- **expert**: 专家级写作，语言专业严谨，技术深度高

## 🔍 系统监控

### 健康检查
```bash
curl http://localhost:8000/health
```

### 获取任务状态
```bash
curl http://localhost:8000/api/tasks
```

### 获取数据集列表
```bash
curl http://localhost:8000/api/datasets
```

## 📊 性能参考

基于测试数据：
- **分析文档**: 约2-3分钟
- **生成大纲**: 约1-2分钟
- **生成内容**: 约1-2分钟
- **完整流程**: 约6-7分钟

## 🐛 故障排除

### 常见问题

1. **RAGFlow连接失败**
   - 检查RAGFlow服务是否启动
   - 确认API密钥配置正确
   - 检查网络连接

2. **DeepSeek API调用失败**
   - 确认API密钥有效
   - 检查账户余额
   - 确认网络可访问DeepSeek API

3. **生成内容质量不佳**
   - 尝试使用更高的quality设置
   - 检查招标文档是否完整上传
   - 确认文档解析状态正常

### 日志查看

后端日志会显示详细的执行过程，包括：
- RAGFlow检索结果
- AI Agent执行状态
- 任务完成时间
- 错误信息

## 📞 技术支持

如遇到问题，请提供以下信息：
1. 错误日志
2. 请求参数
3. 系统环境信息
4. 复现步骤

## 🔄 版本更新

当前版本：v2.2.0

主要特性：
- ✅ 分步骤流程支持
- ✅ 多级标题大纲生成
- ✅ 专业标书内容撰写
- ✅ 用户确认机制
- ✅ 完整的API文档