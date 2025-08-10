# 标书生成系统 CrewAI版

基于CrewAI的智能标书生成系统，使用多个AI Agent协作完成标书解读、大纲生成和内容撰写。

## 🤖 AI Agent架构

### 核心Agent

1. **文档分析专家 (Document Analyst)**
   - 负责深入分析招标文档
   - 提取关键信息和评分标准
   - 理解项目需求和技术要求

2. **大纲生成专家 (Outline Generator)**
   - 基于文档分析结果生成技术方案大纲
   - 确保结构完整、逻辑清晰
   - 针对性回应评分要求

3. **内容撰写专家 (Content Writer)**
   - 根据大纲撰写详细的标书内容
   - 突出技术优势和服务特色
   - 确保内容专业、有说服力

4. **质量审核专家 (Quality Reviewer)**
   - 审核标书内容的完整性和准确性
   - 提供优化建议和改进方案
   - 确保符合招标要求

## 🛠️ 技术栈

- **AI框架**: CrewAI (多Agent协作)
- **Web框架**: FastAPI
- **文档检索**: RAGFlow集成
- **LLM**: DeepSeek API
- **配置管理**: Pydantic Settings

## 🚀 快速开始

### 1. 环境准备

```bash
# 进入项目目录
cd backend/tender-crew-ai

# 安装依赖
pip install -r requirements.txt
```

### 2. 配置环境变量

```bash
# 复制环境配置文件
cp .env.example .env

# 编辑配置文件，填入你的API密钥
vim .env
```

必需的配置项：
```env
DEEPSEEK_API_KEY=sk-your-deepseek-api-key
RAGFLOW_API_KEY=ragflow-FmYTZmNmYyMDNmYzExZjA4OGFjZGU3Nm
RAGFLOW_BASE_URL=http://192.168.30.220:9380
```

注意：系统使用现有的RAGFlow服务器，无需单独部署RAGFlow。

### 3. 启动服务

```bash
# 使用启动脚本
python start.py

# 或直接使用uvicorn
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 4. 访问API文档

启动后访问以下地址查看API文档：
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## 📡 API接口

### 健康检查
```http
GET /health
```

### 文档分析
```http
POST /api/analyze
Content-Type: application/json

{
  "project_name": "项目名称",
  "dataset_id": "RAGFlow数据集ID",
  "document_id": "可选的文档ID"
}
```

### 大纲生成
```http
POST /api/outline
Content-Type: application/json

{
  "project_name": "项目名称",
  "analysis_result": "文档分析结果"
}
```

### 内容生成
```http
POST /api/content
Content-Type: application/json

{
  "project_name": "项目名称",
  "outline": "大纲内容",
  "settings": {
    "length": "medium",
    "quality": "expert"
  }
}
```

### 完整流水线
```http
POST /api/full-pipeline
Content-Type: application/json

{
  "project_name": "项目名称",
  "dataset_id": "RAGFlow数据集ID",
  "document_id": "可选的文档ID",
  "settings": {
    "length": "medium",
    "quality": "expert"
  }
}
```

## 🧪 测试

```bash
# 运行测试脚本
python test_crew.py
```

测试脚本将验证：
- 服务健康状态
- RAGFlow连接
- 文档分析功能
- 大纲生成功能
- 完整流水线

## 📊 生成设置

### 长度设置 (`length`)
- `short`: 短篇 - 简洁明了，重点突出
- `medium`: 中篇 - 详细完整，包含必要说明
- `medium-long`: 中长篇 - 较为详细，充分分析
- `long`: 长篇 - 全面深入，详细论证
- `extra-long`: 超长篇 - 极其详细，完整方案

### 质量设置 (`quality`)
- `standard`: 标准写作 - 语言清晰规范
- `expert`: 专家写作 - 语言专业严谨，技术深度高

## 🏗️ 项目结构

```
backend/tender-crew-ai/
├── agents/
│   └── tender_agents.py      # AI Agent定义
├── tasks/
│   └── tender_tasks.py       # 任务定义
├── tools/
│   └── ragflow_tool.py       # RAGFlow集成工具
├── api/
│   └── models.py             # API数据模型
├── config/
│   └── settings.py           # 配置管理
├── logs/                     # 日志目录
├── main.py                   # FastAPI应用入口
├── tender_crew.py            # 主要Crew类
├── start.py                  # 启动脚本
├── test_crew.py              # 测试脚本
├── requirements.txt          # 依赖包
├── .env                      # 环境配置
└── README.md                 # 项目文档
```

## 🔄 工作流程

1. **文档分析阶段**
   - Document Analyst使用RAGFlow工具检索招标文档
   - 分析项目需求、评分标准、技术要求
   - 生成结构化的分析报告

2. **大纲生成阶段**
   - Outline Generator基于分析结果
   - 生成符合招标要求的技术方案大纲
   - 确保覆盖所有评分项

3. **内容撰写阶段**
   - Content Writer根据大纲撰写详细内容
   - 突出技术优势和服务特色
   - 确保内容专业、有说服力

4. **质量审核阶段**
   - Quality Reviewer审核内容质量
   - 检查完整性、准确性、合规性
   - 提供优化建议

## 🔧 故障排除

### 常见问题

1. **Agent执行失败**
   - 检查API密钥是否正确配置
   - 确认RAGFlow服务正常运行
   - 查看日志文件排查具体错误

2. **RAGFlow连接失败**
   - 确认RAGFlow服务器(http://192.168.30.220:9380)可访问
   - 验证API密钥配置是否正确
   - 检查网络连接和防火墙设置

3. **内容生成质量不佳**
   - 调整生成设置（length、quality）
   - 检查输入的大纲质量
   - 考虑使用更高质量的LLM模型

## 🚀 部署

### 本地部署
```bash
python start.py
```

### Docker部署
```bash
# 使用Docker Compose（推荐）
docker-compose up -d

# 或者单独构建和运行
docker build -t tender-crew-ai .
docker run -p 8000:8000 \
  -e DEEPSEEK_API_KEY=sk-your-deepseek-api-key \
  -e RAGFLOW_API_KEY=ragflow-FmYTZmNmYyMDNmYzExZjA4OGFjZGU3Nm \
  -e RAGFLOW_BASE_URL=http://192.168.30.220:9380 \
  tender-crew-ai
```

## 📈 性能优化

- Agent并发执行优化
- RAGFlow检索结果缓存
- 长文本分段处理
- 内存使用优化

## 🤝 贡献

欢迎提交Issue和Pull Request来改进这个项目！

## 📄 许可证

MIT License