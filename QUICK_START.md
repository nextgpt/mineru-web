# 标书生成系统快速启动指南

## 系统架构

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   前端 (Vue3)   │───▶│  后端 (FastAPI) │───▶│  RAGFlow + AI   │
│  localhost:5173 │    │  localhost:8000 │    │  文档检索+生成  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 快速启动步骤

### 1. 启动后端API服务

```bash
# 进入后端目录
cd backend/tender-api

# 检查环境设置
python check_setup.py

# 如果检查通过，启动服务
python start.py
```

后端服务将在 http://localhost:8000 启动

### 2. 配置API密钥

编辑 `backend/tender-api/.env` 文件：

```env
# DeepSeek API密钥（必需）
DEEPSEEK_API_KEY=sk-your-deepseek-api-key

# RAGFlow API密钥（如果有RAGFlow服务）
RAGFLOW_API_KEY=ragflow-your-api-key
RAGFLOW_BASE_URL=http://localhost:9380
```

### 3. 启动前端服务

```bash
# 进入前端目录
cd frontend

# 启动开发服务器
npm run dev
```

前端服务将在 http://localhost:5173 启动

### 4. 访问系统

打开浏览器访问：http://localhost:5173

## API文档

后端API文档：http://localhost:8000/docs

## 主要功能

### 1. 文档上传
- 支持PDF、DOC、DOCX格式
- 自动解析和向量化存储

### 2. 大纲生成
- 五阶段智能分析
- 基于RAGFlow文档检索
- 实时进度显示

### 3. 内容生成
- 智能分段处理
- 并发生成优化
- 流式实时预览
- 质量检查和优化

## 测试API

```bash
# 进入后端目录
cd backend/tender-api

# 运行API测试
python test_api.py
```

## 故障排除

### 后端启动失败
1. 检查Python版本（需要3.8+）
2. 安装依赖：`pip install -r requirements.txt`
3. 检查.env配置文件
4. 查看日志：`logs/tender_api_YYYYMMDD.log`

### 前端连接失败
1. 确认后端服务正常运行
2. 检查前端配置：`frontend/src/config/index.ts`
3. 检查CORS设置

### API调用失败
1. 验证DeepSeek API密钥
2. 检查网络连接
3. 查看API文档：http://localhost:8000/docs

## 生产部署

### 使用Docker

```bash
# 构建镜像
cd backend/tender-api
docker build -t tender-api .

# 运行容器
docker run -p 8000:8000 \
  -e DEEPSEEK_API_KEY=your-key \
  -e RAGFLOW_API_KEY=your-key \
  tender-api
```

### 使用docker-compose

```bash
cd backend/tender-api
docker-compose up -d
```

## 开发说明

### 后端开发
- 基于FastAPI框架
- 异步处理，支持高并发
- 模块化设计，易于扩展

### 前端开发
- Vue3 + TypeScript
- Element Plus UI组件
- Pinia状态管理

## 技术支持

如遇问题，请查看：
1. 项目README文档
2. API文档：http://localhost:8000/docs
3. 日志文件：`backend/tender-api/logs/`