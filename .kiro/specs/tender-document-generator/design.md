# 招标文件智能生成标书系统设计文档

## 概述

本系统基于现有的mineru-web前端架构，集成RAGFLOW文档解析服务和deepseek-32B大模型，为用户提供智能化的标书生成服务。系统采用Vue 3 + TypeScript + Element Plus技术栈，通过RESTful API与RAGFLOW服务器通信，实现文档上传、解析、知识库检索和智能内容生成功能。

## 架构设计

### 系统架构图

```mermaid
graph TB
    subgraph "前端层 (Vue 3 + TypeScript)"
        A[首页组件] --> B[项目管理组件]
        B --> C[文档预览组件]
        C --> D[标书生成组件]
        D --> E[内容编辑组件]
    end
    
    subgraph "API层"
        F[RAGFLOW API服务]
        G[DeepSeek API服务]
        H[本地存储服务]
    end
    
    subgraph "外部服务"
        I[RAGFLOW服务器<br/>192.168.30.220]
        J[DeepSeek-32B模型]
    end
    
    A --> F
    B --> F
    C --> F
    D --> F
    D --> G
    E --> H
    
    F --> I
    G --> J
```

### 技术栈

- **前端框架**: Vue 3 + TypeScript
- **UI组件库**: Element Plus
- **状态管理**: Pinia
- **路由管理**: Vue Router
- **HTTP客户端**: Axios
- **文档处理**: mammoth (Word), docx (Word生成)
- **Markdown渲染**: markdown-it + katex

## 双栏布局设计规范

### 布局原则

1. **固定双栏结构**: 左侧40%显示招标文档原文，右侧60%显示Agent执行过程
2. **响应式设计**: 在小屏幕设备上可切换为上下布局
3. **内容同步**: 左右面板内容实时同步，相互关联
4. **状态持久化**: 用户的展开/收起状态、滚动位置等需要保存

### 视觉设计规范

1. **颜色方案**:
   - 主色调: #409EFF (Element Plus 主色)
   - 成功色: #67C23A
   - 警告色: #E6A23C
   - 错误色: #F56C6C
   - 背景色: #F5F7FA

2. **间距规范**:
   - 面板间距: 1px 分割线
   - 内容边距: 16px
   - 组件间距: 12px

3. **字体规范**:
   - 标题字体: 16px, font-weight: 600
   - 正文字体: 14px, line-height: 1.6
   - 辅助文字: 12px, color: #909399

### Agent任务展示设计

1. **任务卡片设计**:
   - 可折叠的任务卡片
   - 状态图标和进度条
   - 实时更新的执行步骤

2. **进度指示器**:
   - 整体进度条
   - 分步骤进度显示
   - 百分比数值显示

3. **状态指示**:
   - 等待中: 灰色图标
   - 执行中: 蓝色动画图标
   - 已完成: 绿色勾选图标
   - 错误: 红色错误图标

## 组件设计

### 1. 导航组件 (Navigation)

**功能**: 提供系统主导航，包含"首页"和"项目"两个主要入口

**接口**:
```typescript
interface NavigationProps {
  currentRoute: string
}

interface NavigationEmits {
  navigate: (route: string) => void
}
```

### 2. 首页组件 (Home)

**功能**: 显示系统介绍和快速上传入口

**状态管理**:
```typescript
interface HomeState {
  systemInfo: {
    title: string
    description: string
    features: string[]
  }
}
```

### 3. 项目管理组件 (ProjectManager)

**功能**: 管理用户上传的招标文件，支持卡片和列表两种展示模式

**状态管理**:
```typescript
interface ProjectState {
  projects: TenderProject[]
  viewMode: 'card' | 'list'
  loading: boolean
  pagination: {
    page: number
    pageSize: number
    total: number
  }
}

interface TenderProject {
  id: string
  name: string
  fileName: string
  uploadTime: string
  status: 'uploading' | 'parsing' | 'ready' | 'error'
  datasetId?: string
  documentId?: string
}
```

### 4. 文档上传组件 (DocumentUpload)

**功能**: 处理文件上传到RAGFLOW服务器

**API集成**:
```typescript
class RAGFlowService {
  async createDataset(name: string): Promise<Dataset>
  async uploadDocument(datasetId: string, file: File): Promise<Document>
  async parseDocument(datasetId: string, documentIds: string[]): Promise<void>
  async retrieveContent(datasetId: string, question: string): Promise<RetrievalResult>
}
```

### 5. 双栏布局文档预览组件 (StepwiseTenderGenerator)

**功能**: 实现左右双栏布局，左侧固定显示招标文档原文，右侧展示Agent任务执行过程

**布局设计**:
```
┌─────────────────────────────────────────────────────────┐
│                    顶部标题栏                              │
├─────────────────────┬───────────────────────────────────┤
│                     │                                   │
│    左侧面板(40%)      │         右侧面板(60%)              │
│                     │                                   │
│   ┌─────────────┐   │   ┌─────────────────────────────┐ │
│   │ 招标书原文   │   │   │    Agent执行过程             │ │
│   │             │   │   │                             │ │
│   │ - 文档标题   │   │   │ - 需求理解概况               │ │
│   │ - 项目信息   │   │   │ - 详细需求分析               │ │
│   │ - 文档内容   │   │   │ - 实时进度显示               │ │
│   │ - 滚动查看   │   │   │ - 任务状态指示               │ │
│   └─────────────┘   │   └─────────────────────────────┘ │
│                     │                                   │
└─────────────────────┴───────────────────────────────────┘
```

**状态管理**:
```typescript
interface StepwiseGeneratorState {
  currentProject: TenderProject
  documentContent: string
  documentLoading: boolean
  leftPanelWidth: number
  rightPanelWidth: number
  expandedSections: {
    requirements: boolean
    details: boolean
  }
  agentTasks: AgentTask[]
}

interface AgentTask {
  id: string
  title: string
  status: 'pending' | 'processing' | 'completed' | 'error'
  progress: number
  steps: TaskStep[]
  result?: string
  expanded: boolean
}

interface TaskStep {
  id: string
  description: string
  status: 'pending' | 'processing' | 'completed' | 'error'
  progress: number
  message?: string
}
```

**左侧面板组件设计**:
```typescript
interface LeftPanelProps {
  documentContent: string
  projectInfo: {
    name: string
    id: string
    agency: string
  }
  loading: boolean
}
```

**右侧面板组件设计**:
```typescript
interface RightPanelProps {
  agentTasks: AgentTask[]
  currentStep: string
  overallProgress: number
  onTaskToggle: (taskId: string) => void
  onRetry: (taskId: string) => void
}
```

### 6. 左侧文档展示组件 (DocumentPanel)

**功能**: 展示招标文档原文内容，提供良好的阅读体验

**组件结构**:
```typescript
interface DocumentPanelProps {
  documentContent: string
  projectInfo: ProjectInfo
  loading: boolean
  onRefresh?: () => void
}

interface ProjectInfo {
  name: string
  id: string
  agency: string
  uploadTime: string
}
```

**功能特性**:
- 文档内容的格式化显示
- 支持长文档的滚动浏览
- 文档信息的结构化展示
- 加载状态的骨架屏效果

### 7. 右侧Agent任务组件 (AgentTaskPanel)

**功能**: 展示Agent任务的详细执行过程和实时状态

**组件结构**:
```typescript
interface AgentTaskPanelProps {
  tasks: AgentTask[]
  currentStep: string
  overallProgress: number
  onTaskToggle: (taskId: string) => void
  onRetry: (taskId: string) => void
  onStartGeneration: () => void
}

interface AgentTask {
  id: string
  title: string
  description: string
  status: TaskStatus
  progress: number
  steps: TaskStep[]
  result?: string
  expanded: boolean
  startTime?: Date
  endTime?: Date
}

interface TaskStep {
  id: string
  description: string
  status: TaskStatus
  progress: number
  message?: string
  details?: string
}

type TaskStatus = 'pending' | 'processing' | 'completed' | 'error'
```

**任务类型定义**:
1. **需求理解概况任务**:
   - 阅读招标文件
   - 分析招标公告和服务需求
   - 理解项目概况和详细需求
   - 理解甲方单位及预算信息
   - 整合项目信息

2. **详细需求分析任务**:
   - 分析招标需求内容
   - 整理项目需求项
   - 分析需求重要程度
   - 整理分析结果

### 8. 大纲生成组件 (OutlineGenerator)

**功能**: 执行五阶段大纲生成流程，集成到右侧Agent任务面板中

**状态管理**:
```typescript
interface OutlineState {
  currentStage: number
  stages: OutlineStage[]
  isGenerating: boolean
  finalOutline: string
}

interface OutlineStage {
  id: number
  title: string
  prompt: string
  result: string
  status: 'pending' | 'processing' | 'completed' | 'error'
}
```

### 9. 标书生成组件 (ProposalGenerator)

**功能**: 基于大纲生成详细标书内容

**API集成**:
```typescript
class DeepSeekService {
  async generateContent(outline: string, settings: GenerationSettings): Promise<string>
  private splitOutline(outline: string): string[]
  private generateChunk(chunk: string): Promise<string>
}
```

### 10. 内容编辑组件 (ContentEditor)

**功能**: 提供富文本编辑和保存功能

**状态管理**:
```typescript
interface EditorState {
  content: string
  isDirty: boolean
  autoSaveTimer: number | null
}
```

## 数据模型

### 1. 项目数据模型

```typescript
interface TenderProject {
  id: string
  name: string
  fileName: string
  fileSize: number
  uploadTime: string
  status: ProjectStatus
  datasetId?: string
  documentId?: string
  settings?: GenerationSettings
  outline?: string
  content?: string
  lastModified: string
}

type ProjectStatus = 'uploading' | 'parsing' | 'ready' | 'generating' | 'completed' | 'error'
```

### 2. 生成设置模型

```typescript
interface GenerationSettings {
  length: 'short' | 'medium' | 'long'
  quality: 'expert' | 'standard'
}
```

### 3. RAGFLOW API模型

```typescript
interface Dataset {
  id: string
  name: string
  chunk_method: string
  status: string
  create_time: number
}

interface Document {
  id: string
  name: string
  dataset_id: string
  size: number
  status: string
  chunk_count: number
}

interface RetrievalResult {
  chunks: Chunk[]
  total: number
}

interface Chunk {
  content: string
  similarity: number
  document_id: string
}
```

## 接口设计

### 1. RAGFLOW API集成

**基础配置**:
```typescript
const RAGFLOW_CONFIG = {
  baseURL: 'http://192.168.30.220',
  apiKey: 'ragflow-FmYTZmNmYyMDNmYzExZjA4OGFjZGU3Nm',
  timeout: 30000
}
```

**主要接口**:

1. **创建数据集**
   - `POST /api/v1/datasets`
   - 参数: `{ name, chunk_method: 'book' }`

2. **上传文档**
   - `POST /api/v1/datasets/{dataset_id}/documents`
   - 参数: FormData with file

3. **解析文档**
   - `POST /api/v1/datasets/{dataset_id}/chunks`
   - 参数: `{ document_ids: [string] }`

4. **检索内容**
   - `POST /api/v1/retrieval`
   - 参数: `{ question, dataset_ids, similarity_threshold: 0.2 }`

### 2. DeepSeek API集成

**配置**:
```typescript
const DEEPSEEK_CONFIG = {
  model: 'deepseek-32b',
  maxTokens: 4096,
  temperature: 0.7
}
```

**接口**:
```typescript
interface DeepSeekRequest {
  model: string
  messages: ChatMessage[]
  max_tokens: number
  temperature: number
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}
```

### 3. 本地存储接口

**项目数据存储**:
```typescript
class LocalStorageService {
  saveProject(project: TenderProject): void
  getProject(id: string): TenderProject | null
  getAllProjects(): TenderProject[]
  deleteProject(id: string): void
  updateProject(id: string, updates: Partial<TenderProject>): void
}
```

## 错误处理

### 1. API错误处理

```typescript
class APIErrorHandler {
  static handle(error: AxiosError): void {
    switch (error.response?.status) {
      case 401:
        ElMessage.error('API认证失败，请检查密钥配置')
        break
      case 404:
        ElMessage.error('请求的资源不存在')
        break
      case 500:
        ElMessage.error('服务器内部错误，请稍后重试')
        break
      default:
        ElMessage.error('网络请求失败，请检查网络连接')
    }
  }
}
```

### 2. 文件上传错误处理

```typescript
class UploadErrorHandler {
  static validateFile(file: File): boolean {
    const maxSize = 200 * 1024 * 1024 // 200MB
    const allowedTypes = ['.pdf', '.doc', '.docx']
    
    if (file.size > maxSize) {
      ElMessage.error('文件大小不能超过200MB')
      return false
    }
    
    const fileExt = file.name.toLowerCase().substring(file.name.lastIndexOf('.'))
    if (!allowedTypes.includes(fileExt)) {
      ElMessage.error('不支持的文件类型')
      return false
    }
    
    return true
  }
}
```

## 测试策略

### 1. 单元测试

- 组件逻辑测试
- API服务测试
- 工具函数测试

### 2. 集成测试

- RAGFLOW API集成测试
- DeepSeek API集成测试
- 端到端流程测试

### 3. 用户体验测试

- 文件上传流程测试
- 大纲生成流程测试
- 内容编辑功能测试

## 性能优化

### 1. 前端优化

- 组件懒加载
- 虚拟滚动（大量项目列表）
- 图片懒加载
- 防抖处理（搜索、自动保存）

### 2. API优化

- 请求缓存
- 并发控制
- 超时处理
- 重试机制

### 3. 内容生成优化

- 分段生成（避免token限制）
- 流式输出（实时显示生成进度）
- 缓存机制（避免重复生成）

## CSS样式规范

### 双栏布局样式

```scss
.stepwise-tender-generator {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.generator-header {
  flex-shrink: 0;
  padding: 20px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  text-align: center;
}

.dual-panel-container {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.left-panel {
  width: 40%;
  border-right: 1px solid #e4e7ed;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.right-panel {
  width: 60%;
  display: flex;
  flex-direction: column;
  background: #f5f7fa;
}

.panel-header {
  flex-shrink: 0;
  padding: 16px 20px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
```

### Agent任务卡片样式

```scss
.task-section {
  margin-bottom: 12px;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
  
  &.active {
    border-color: #409eff;
    box-shadow: 0 2px 8px rgba(64, 158, 255, 0.1);
  }
  
  &.completed {
    border-color: #67c23a;
    
    .task-header {
      background: #f0f9ff;
    }
  }
}

.task-header {
  padding: 16px 20px;
  background: #fafafa;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 12px;
  transition: background-color 0.3s;
  
  &:hover {
    background: #f0f0f0;
  }
}

.task-icon {
  color: #409eff;
  font-size: 18px;
}

.task-title {
  flex: 1;
  font-weight: 600;
  color: #303133;
}

.expand-icon {
  transition: transform 0.3s;
  color: #909399;
  
  &.expanded {
    transform: rotate(180deg);
  }
}

.success-icon {
  color: #67c23a;
  font-size: 18px;
}
```

### 进度条样式

```scss
.progress-list {
  padding: 16px 20px;
}

.progress-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 8px 0;
  
  &.active {
    .progress-text {
      color: #409eff;
      font-weight: 500;
    }
  }
  
  &.completed {
    .progress-text {
      color: #67c23a;
    }
    
    .progress-fill {
      background: #67c23a;
    }
  }
}

.progress-bar {
  width: 100px;
  height: 6px;
  background: #e4e7ed;
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #409eff;
  transition: width 0.3s ease;
}

.progress-text {
  flex: 1;
  font-size: 14px;
  color: #606266;
}

.progress-percent {
  font-size: 12px;
  color: #909399;
  min-width: 40px;
  text-align: right;
}
```

### 文档展示样式

```scss
.document-content {
  flex: 1;
  overflow: auto;
  padding: 20px;
}

.document-title {
  font-size: 24px;
  font-weight: 600;
  color: #303133;
  text-align: center;
  margin-bottom: 20px;
}

.document-info {
  background: #f8f9fa;
  padding: 16px;
  border-radius: 8px;
  margin-bottom: 20px;
  
  p {
    margin: 8px 0;
    font-size: 14px;
    color: #606266;
    
    strong {
      color: #303133;
    }
  }
}

.document-body {
  line-height: 1.8;
  color: #303133;
  
  .requirement-item {
    margin-bottom: 20px;
    
    h4 {
      color: #409eff;
      margin-bottom: 8px;
    }
    
    p {
      margin: 0;
      text-indent: 2em;
    }
  }
}
```

### 响应式设计

```scss
@media (max-width: 1024px) {
  .dual-panel-container {
    flex-direction: column;
  }
  
  .left-panel,
  .right-panel {
    width: 100%;
  }
  
  .left-panel {
    height: 40%;
    border-right: none;
    border-bottom: 1px solid #e4e7ed;
  }
  
  .right-panel {
    height: 60%;
  }
}

@media (max-width: 768px) {
  .generator-header {
    padding: 16px;
    
    h2 {
      font-size: 18px;
    }
  }
  
  .panel-header {
    padding: 12px 16px;
  }
  
  .document-content,
  .agent-tasks-container {
    padding: 16px;
  }
}
```

## 安全考虑

### 1. API安全

- API密钥安全存储
- 请求签名验证
- 跨域请求控制

### 2. 数据安全

- 敏感信息加密存储
- 用户数据隔离
- 文件上传安全检查

### 3. 前端安全

- XSS防护
- CSRF防护
- 输入验证和清理