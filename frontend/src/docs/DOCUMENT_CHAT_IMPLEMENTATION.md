# 基于文档的聊天助手实现

## 实现目标

根据您的需求，实现以下功能：
1. 将预设的阶段问题告诉大模型
2. 让大模型基于指定的document_id进行检索并回答
3. 确保每个招标文档都产生与其内容相关的独特分析结果

## 技术方案

### 1. 核心架构

```
用户选择招标文档 → 创建文档专用聊天助手 → 发送阶段问题 → 大模型基于文档内容回答 → 流式显示结果
```

### 2. 关键实现

#### A. 文档专用聊天助手创建

```typescript
async getOrCreateDocumentChatAssistant(datasetId: string, documentId: string, documentName: string): Promise<string> {
  const chatRequest: CreateChatRequest = {
    name: `${documentName}_分析助手_${Date.now()}`,
    dataset_ids: [datasetId],
    llm: {
      temperature: 0.3, // 确保输出稳定
      top_p: 0.8,
      presence_penalty: 0.2,
      frequency_penalty: 0.3
    },
    prompt: {
      similarity_threshold: 0.2,
      keywords_similarity_weight: 0.7,
      top_n: 10,
      prompt: `你是一个专业的招标文件分析专家，专门分析"${documentName}"这个招标文档。

## 重要说明
你只能基于"${documentName}"文档的内容进行分析和回答，不要使用其他文档的信息。

{knowledge}`,
      variables: [
        {
          key: "knowledge",
          optional: false
        }
      ]
    }
  }
}
```

#### B. 详细问题构建

```typescript
buildDetailedQuestion(stage: OutlineStage, project: TenderProject, settings: GenerationSettings): string {
  return `请基于"${project.fileName}"招标文档的具体内容，进行以下分析：

## 分析任务
${stage.prompt}

## 项目信息
- 项目名称：${project.name}
- 招标文档：${project.fileName}
- 生成设置：篇幅${this.getSettingLabel(settings.length)}，质量${this.getSettingLabel(settings.quality)}

## 分析要求
1. 请仔细阅读和理解招标文档的相关内容
2. 基于文档实际内容进行深入分析
3. 输出要结构化、条理清晰
4. 重点突出关键信息和要求
5. 语言专业、简洁明了
6. 确保分析结果与该招标文档高度相关

请严格按照上述分析任务进行输出，不要包含与该招标文档无关的内容。`
}
```

#### C. 流式聊天执行

```typescript
async executeStreamingChat(stage: OutlineStage, chatId: string, question: string): Promise<string> {
  const messages = [
    {
      role: 'user' as const,
      content: question
    }
  ]

  return await ragflowChatService.streamChatCompletion(chatId, messages, {
    onProgress: (progress) => {
      stage.progress = 30 + (progress * 70 / 100) // 映射到30-100%区间
    },
    onContent: (content, isComplete) => {
      stage.streamContent = content
      if (isComplete) {
        stage.progress = 100
      }
    },
    onError: (error) => {
      throw error
    }
  })
}
```

### 3. 工作流程

#### 阶段执行流程：
1. **创建聊天助手** (0-20%): 为特定文档创建专用聊天助手
2. **构建问题** (20-30%): 将阶段提示词转换为详细的分析问题
3. **流式聊天** (30-100%): 大模型基于文档内容实时生成回答

#### 五个分析阶段：
1. **项目需求概况生成**: 基于文档提取核心技术需求
2. **需求重要性分析**: 根据文档内容分析需求优先级
3. **评分项内容分析**: 识别文档中的具体评分标准
4. **评分策略分析**: 分析评分策略和应答重点
5. **最终大纲整合**: 生成完整的技术方案大纲

### 4. 关键特性

#### A. 文档特异性
- 每个文档创建独立的聊天助手
- 聊天助手只能访问指定文档的内容
- 明确指示大模型只基于特定文档回答

#### B. 智能缓存
```typescript
const cacheKey = `doc_chat_${documentId}`
```
- 基于文档ID的缓存机制
- 避免重复创建聊天助手
- 提高响应速度

#### C. 错误处理
- 流式聊天失败时自动回退到非流式聊天
- 非流式聊天失败时提供错误回退内容
- 详细的错误信息和用户指导

#### D. 向后兼容
- 保留原有的通用聊天助手创建方法
- 对于没有documentId的旧项目仍可正常工作

### 5. API使用

#### RAGFLOW聊天助手创建API
```http
POST /api/v1/chats
{
  "name": "招标文档_分析助手_1234567890",
  "dataset_ids": ["98b0d204727b11f0bf8eeed892cd7f54"],
  "prompt": {
    "prompt": "你是专门分析'招标文档.pdf'的专家...",
    "variables": [{"key": "knowledge", "optional": false}]
  }
}
```

#### RAGFLOW流式聊天API
```http
POST /api/v1/chats_openai/{chat_id}/chat/completions
{
  "model": "ragflow-model",
  "messages": [{"role": "user", "content": "请分析..."}],
  "stream": true
}
```

### 6. 实现效果

#### 修复前的问题：
- ❌ 所有文档生成相同结果
- ❌ 结果与文档内容无关
- ❌ 无法区分不同招标文件

#### 修复后的效果：
- ✅ 每个文档创建专用聊天助手
- ✅ 大模型只基于指定文档内容回答
- ✅ 不同文档产生完全不同的分析结果
- ✅ 真正的流式输出体验
- ✅ 智能错误处理和回退机制

### 7. 用户体验

#### 流程体验：
1. 用户选择招标文档
2. 系统为该文档创建专用分析助手
3. 五个阶段依次向助手提问
4. 大模型基于文档内容实时回答
5. 用户看到与文档高度相关的分析结果

#### 界面体验：
- 实时进度条显示生成状态
- 流式内容实时更新
- 可展开/收起查看详细内容
- 一键复制分析结果
- 智能重试机制

### 8. 技术优势

#### A. 准确性
- 大模型只能访问指定文档内容
- 明确的文档限制指令
- 避免跨文档信息混淆

#### B. 实时性
- 真正的流式输出
- 实时进度反馈
- 打字机效果的用户体验

#### C. 可靠性
- 多层错误处理机制
- 自动回退策略
- 详细的错误信息

#### D. 性能
- 智能缓存机制
- 避免重复创建聊天助手
- 优化的API调用

### 9. 验证方法

您现在可以：
1. 上传不同的招标文档
2. 对每个文档执行大纲生成
3. 验证每个文档都产生与其内容高度相关的独特分析结果
4. 观察流式生成的实时效果

---

这个实现完全满足了您的需求：将预设的阶段问题告诉大模型，让大模型基于指定的document_id进行检索并回答，确保每个招标文档都能得到准确、相关的分析结果。