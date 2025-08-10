<template>
  <div class="proposal-generator">
    <!-- 生成控制面板 -->
    <div class="generation-control">
      <div class="control-header">
        <h3>标书内容生成</h3>
        <div class="control-actions">
          <el-button 
            v-if="!isGenerating" 
            type="primary" 
            @click="startGeneration"
            :disabled="!outline || outline.trim().length === 0"
          >
            开始生成
          </el-button>
          <el-button 
            v-else 
            type="danger" 
            @click="cancelGeneration"
          >
            取消生成
          </el-button>
        </div>
      </div>

      <!-- 生成进度 -->
      <div v-if="isGenerating" class="generation-progress">
        <div class="progress-info">
          <span class="progress-label">生成进度</span>
          <span class="progress-stats">{{ currentChunk }}/{{ totalChunks }} 段落</span>
          <span class="progress-percentage">{{ progressPercentage }}%</span>
        </div>
        <el-progress 
          :percentage="progressPercentage" 
          :stroke-width="8"
          :show-text="false"
          class="progress-bar"
        />
        <div class="progress-status">{{ progressStatus }}</div>
      </div>
    </div>

    <!-- 实时预览区域 -->
    <div class="content-preview">
      <div class="preview-header">
        <h4>生成内容预览</h4>
        <div class="preview-actions">
          <el-button 
            v-if="generatedContent" 
            type="text" 
            size="small"
            @click="copyContent"
          >
            复制内容
          </el-button>
          <el-button 
            v-if="generatedContent" 
            type="text" 
            size="small"
            @click="exportContent"
          >
            导出文档
          </el-button>
        </div>
      </div>

      <div class="preview-content">
        <div v-if="!generatedContent && !isGenerating" class="empty-state">
          <el-empty description="暂无生成内容">
            <template #image>
              <el-icon size="64" color="#c0c4cc">
                <Document />
              </el-icon>
            </template>
          </el-empty>
        </div>

        <div v-else class="content-display">
          <!-- 实时生成内容 -->
          <div class="generated-content">
            <pre class="content-text">{{ displayContent }}</pre>
            
            <!-- 生成中的光标效果 -->
            <span v-if="isGenerating" class="typing-cursor">|</span>
          </div>

          <!-- 内容统计 -->
          <div v-if="generatedContent" class="content-stats">
            <div class="stats-item">
              <span class="stats-label">字数:</span>
              <span class="stats-value">{{ contentStats.characters }}</span>
            </div>
            <div class="stats-item">
              <span class="stats-label">段落:</span>
              <span class="stats-value">{{ contentStats.paragraphs }}</span>
            </div>
            <div class="stats-item">
              <span class="stats-label">生成时间:</span>
              <span class="stats-value">{{ formatDuration(generationTime) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 错误信息 -->
    <div v-if="error" class="error-display">
      <el-alert
        title="生成过程中发生错误"
        :description="error"
        type="error"
        show-icon
        :closable="false"
      />
      <div class="error-actions">
        <el-button type="primary" @click="retryGeneration">
          重试生成
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Document } from '@element-plus/icons-vue'
import { deepseekService } from '@/api/deepseek'
import type { TenderProject, GenerationSettings } from '@/types/tender'

// Props
interface Props {
  project: TenderProject
  outline: string
  settings: GenerationSettings
}

const props = defineProps<Props>()

// Emits
interface Emits {
  (e: 'generation-completed', content: string): void
  (e: 'content-updated', content: string): void
}

const emit = defineEmits<Emits>()

// 响应式数据
const isGenerating = ref(false)
const generatedContent = ref('')
const currentChunk = ref(0)
const totalChunks = ref(0)
const progressStatus = ref('')
const error = ref('')
const generationStartTime = ref(0)
const generationTime = ref(0)

// 计算属性
const progressPercentage = computed(() => {
  if (totalChunks.value === 0) return 0
  return Math.round((currentChunk.value / totalChunks.value) * 100)
})

const displayContent = computed(() => {
  return generatedContent.value || ''
})

const contentStats = computed(() => {
  const content = generatedContent.value || ''
  const characters = content.length
  const charactersNoSpaces = content.replace(/\s/g, '').length
  const words = content.trim() ? content.trim().split(/\s+/).length : 0
  const lines = content.split('\n').length
  const paragraphs = content.split(/\n\s*\n/).filter(p => p.trim()).length

  return {
    characters,
    charactersNoSpaces,
    words,
    lines,
    paragraphs
  }
})

// 生成控制方法
const startGeneration = async () => {
  if (!props.outline || props.outline.trim().length === 0) {
    ElMessage.warning('请先生成大纲后再开始内容生成')
    return
  }

  try {
    isGenerating.value = true
    generatedContent.value = ''
    currentChunk.value = 0
    error.value = ''
    generationStartTime.value = Date.now()
    
    progressStatus.value = '正在分析大纲结构...'
    
    // 使用DeepSeek服务生成内容
    await generateContentWithProgress()
    
    ElMessage.success('标书内容生成完成')
    emit('generation-completed', generatedContent.value)
    
  } catch (err) {
    console.error('Content generation failed:', err)
    error.value = err instanceof Error ? err.message : '生成过程中发生未知错误'
    ElMessage.error('内容生成失败')
  } finally {
    isGenerating.value = false
    generationTime.value = Date.now() - generationStartTime.value
  }
}

const cancelGeneration = async () => {
  try {
    const result = await ElMessageBox.confirm(
      '确定要取消当前的内容生成吗？已生成的内容将会保留。',
      '确认取消',
      {
        confirmButtonText: '确定',
        cancelButtonText: '继续生成',
        type: 'warning'
      }
    )
    
    if (result === 'confirm') {
      isGenerating.value = false
      progressStatus.value = '生成已取消'
      ElMessage.info('内容生成已取消')
    }
  } catch {
    // 用户点击了"继续生成"，不做任何操作
  }
}

const retryGeneration = () => {
  error.value = ''
  startGeneration()
}

// 内容生成核心逻辑
const generateContentWithProgress = async () => {
  try {
    // 使用新的分段生成逻辑，带进度回调
    const content = await deepseekService.generateContent(
      props.outline,
      props.settings,
      (progressInfo) => {
        // 更新进度状态
        progressStatus.value = progressInfo.message
        currentChunk.value = progressInfo.currentSegment || 0
        totalChunks.value = progressInfo.totalSegments || 100
        
        // 如果是生成阶段，实时更新内容预览
        if (progressInfo.stage === 'generation' && progressInfo.progress > 20) {
          // 这里可以添加实时内容预览逻辑
          emit('content-updated', generatedContent.value)
        }
      }
    )
    
    // 生成完成
    generatedContent.value = content
    currentChunk.value = totalChunks.value
    progressStatus.value = '内容生成完成'
    
  } catch (error) {
    console.error('Segmented generation failed:', error)
    throw error
  }
}

// 工具方法
const copyContent = async () => {
  try {
    await navigator.clipboard.writeText(generatedContent.value)
    ElMessage.success('内容已复制到剪贴板')
  } catch (error) {
    ElMessage.error('复制失败，请手动选择文本复制')
  }
}

const exportContent = () => {
  try {
    const blob = new Blob([generatedContent.value], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${props.project.name}_标书内容.txt`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    
    ElMessage.success('内容已导出')
  } catch (error) {
    ElMessage.error('导出失败')
  }
}

const formatDuration = (milliseconds: number): string => {
  if (milliseconds === 0) return '0秒'
  
  const seconds = Math.floor(milliseconds / 1000)
  if (seconds < 60) {
    return `${seconds}秒`
  }
  
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}分${remainingSeconds}秒`
}

// 监听大纲变化
watch(() => props.outline, (newOutline) => {
  if (!newOutline || newOutline.trim().length === 0) {
    generatedContent.value = ''
    error.value = ''
  }
})

// 组件卸载时清理
onUnmounted(() => {
  if (isGenerating.value) {
    isGenerating.value = false
  }
})
</script>

<style scoped>
.proposal-generator {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 20px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.generation-control {
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  padding: 16px;
  background: #f8f9fa;
}

.control-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.control-header h3 {
  margin: 0;
  color: #303133;
  font-size: 16px;
  font-weight: 600;
}

.generation-progress {
  margin-top: 16px;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 14px;
}

.progress-label {
  color: #606266;
  font-weight: 500;
}

.progress-stats {
  color: #409eff;
  font-weight: 600;
}

.progress-percentage {
  color: #67c23a;
  font-weight: 600;
}

.progress-bar {
  margin-bottom: 8px;
}

.progress-status {
  font-size: 12px;
  color: #909399;
  text-align: center;
}

.content-preview {
  flex: 1;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  overflow: hidden;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #f8f9fa;
  border-bottom: 1px solid #e4e7ed;
}

.preview-header h4 {
  margin: 0;
  color: #303133;
  font-size: 14px;
  font-weight: 600;
}

.preview-actions {
  display: flex;
  gap: 8px;
}

.preview-content {
  min-height: 400px;
  max-height: 600px;
  overflow-y: auto;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 400px;
}

.content-display {
  padding: 16px;
}

.generated-content {
  position: relative;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  padding: 16px;
  margin-bottom: 16px;
  min-height: 300px;
}

.content-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.typing-cursor {
  display: inline-block;
  background: #409eff;
  color: #409eff;
  animation: blink 1s infinite;
  margin-left: 2px;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.content-stats {
  display: flex;
  gap: 24px;
  padding: 12px 16px;
  background: #f8f9fa;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  font-size: 12px;
}

.stats-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.stats-label {
  color: #606266;
}

.stats-value {
  color: #303133;
  font-weight: 600;
}

.error-display {
  padding: 16px;
  border: 1px solid #f56c6c;
  border-radius: 6px;
  background: #fef0f0;
}

.error-actions {
  margin-top: 12px;
  text-align: center;
}
</style>