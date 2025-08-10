<template>
  <div class="outline-generator">
    <!-- 生成进度总览 -->
    <div class="progress-overview">
      <div class="progress-header">
        <h3>大纲生成进度</h3>
        <div class="progress-stats">
          <span class="completed-count">{{ completedStagesCount }}/{{ stages.length }}</span>
          <span class="progress-percentage">{{ progressPercentage }}%</span>
        </div>
      </div>
      
      <!-- 总进度条 -->
      <el-progress 
        :percentage="progressPercentage" 
        :status="hasError ? 'exception' : (isAllStagesCompleted ? 'success' : undefined)"
        :stroke-width="8"
        class="total-progress"
      />
    </div>

    <!-- 阶段列表 -->
    <div class="stages-container">
      <div 
        v-for="stage in stages" 
        :key="stage.id"
        class="stage-item"
        :class="{
          'stage-pending': stage.status === 'pending',
          'stage-processing': stage.status === 'processing',
          'stage-completed': stage.status === 'completed',
          'stage-error': stage.status === 'error',
          'stage-current': currentStage === stage.id
        }"
      >
        <!-- 阶段头部 -->
        <div class="stage-header">
          <div class="stage-info">
            <div class="stage-icon">
              <el-icon v-if="stage.status === 'pending'" class="pending-icon">
                <Clock />
              </el-icon>
              <el-icon v-else-if="stage.status === 'processing'" class="processing-icon">
                <Loading />
              </el-icon>
              <el-icon v-else-if="stage.status === 'completed'" class="completed-icon">
                <Check />
              </el-icon>
              <el-icon v-else-if="stage.status === 'error'" class="error-icon">
                <Close />
              </el-icon>
            </div>
            
            <div class="stage-title-info">
              <h4 class="stage-title">阶段{{ stage.id }}：{{ stage.title }}</h4>
              <p class="stage-prompt">{{ stage.prompt }}</p>
            </div>
          </div>

          <!-- 阶段操作 -->
          <div class="stage-actions">
            <span v-if="stage.startTime && stage.endTime" class="execution-time">
              {{ formatExecutionTime(stage.endTime - stage.startTime) }}
            </span>
            
            <el-button 
              v-if="stage.status === 'error'" 
              type="primary" 
              size="small"
              :loading="isGenerating"
              @click="retryStage(stage.id)"
            >
              重试
            </el-button>
          </div>
        </div>

        <!-- 阶段进度条（处理中时显示） -->
        <div v-if="stage.status === 'processing'" class="stage-progress">
          <div class="progress-info">
            <span class="progress-label">生成进度</span>
            <span class="progress-percentage">{{ stage.progress || 0 }}%</span>
          </div>
          <el-progress 
            :percentage="stage.progress || 0" 
            :stroke-width="6"
            :show-text="false"
            class="stage-progress-bar"
          />
          <div class="progress-status">正在生成阶段{{ stage.id }}内容...</div>
        </div>

        <!-- 阶段内容区域 -->
        <div v-if="stage.result || stage.error || stage.streamContent" class="stage-content">
          <!-- 错误信息 -->
          <div v-if="stage.error" class="stage-error-content">
            <el-alert
              :title="`阶段${stage.id}执行失败`"
              :description="stage.error"
              type="error"
              show-icon
              :closable="false"
            />
          </div>

          <!-- 内容预览和展开控制 -->
          <div v-else class="stage-result">
            <div class="result-header">
              <div class="result-info">
                <span class="result-label">生成结果</span>
                <el-tag 
                  v-if="stage.status === 'processing'" 
                  type="info" 
                  size="small"
                  class="streaming-tag"
                >
                  实时生成中...
                </el-tag>
              </div>
              <div class="result-actions">
                <el-button 
                  type="text" 
                  size="small"
                  @click="toggleStageExpansion(stage.id)"
                >
                  {{ stage.isExpanded ? '收起' : '展开' }}详情
                  <el-icon>
                    <component :is="stage.isExpanded ? iconComponents.ArrowUp : iconComponents.ArrowDown" />
                  </el-icon>
                </el-button>
                <el-button 
                  v-if="stage.result || stage.streamContent"
                  type="text" 
                  size="small"
                  @click="copyStageResult(stage)"
                >
                  复制结果
                </el-button>
              </div>
            </div>
            
            <!-- 内容预览（收起状态） -->
            <div v-if="!stage.isExpanded" class="result-preview">
              <div class="preview-text">
                {{ getContentPreview(stage) }}
              </div>
            </div>

            <!-- 完整内容（展开状态） -->
            <div v-else class="result-content">
              <div class="content-wrapper">
                <pre class="result-text">{{ getStageContent(stage) }}</pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 最终大纲 -->
    <div v-if="finalOutline" class="final-outline">
      <div class="outline-header">
        <h3>最终技术/服务方案大纲</h3>
        <div class="outline-actions">
          <el-button type="primary" @click="copyFinalOutline">
            复制大纲
          </el-button>
          <el-button type="success" @click="proceedToGeneration">
            开始生成标书
          </el-button>
        </div>
      </div>
      
      <div class="outline-content">
        <pre class="outline-text">{{ finalOutline }}</pre>
      </div>
    </div>

    <!-- 全局错误信息 -->
    <div v-if="error" class="global-error">
      <el-alert
        title="大纲生成过程中发生错误"
        :description="error"
        type="error"
        show-icon
        :closable="false"
      />
    </div>

    <!-- 操作按钮 -->
    <div class="action-buttons">
      <div class="left-actions">
        <el-button-group v-if="completedStagesCount > 0" size="small">
          <el-button @click="expandAllStages">展开所有</el-button>
          <el-button @click="collapseAllStages">收起所有</el-button>
        </el-button-group>
      </div>
      
      <div class="right-actions">
        <el-button 
          v-if="isGenerating" 
          type="danger" 
          @click="stopGeneration"
        >
          停止生成
        </el-button>
        
        <el-button 
          v-if="hasError && !isGenerating" 
          type="primary" 
          @click="restartGeneration"
        >
          重新开始
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Clock, Loading, Check, Close, ArrowUp, ArrowDown } from '@element-plus/icons-vue'
import { useOutlineStore } from '@/store/outline'
import { useProjectStore } from '@/store/project'
import type { TenderProject, GenerationSettings } from '@/types/tender'

// 导出图标组件供模板使用
const iconComponents = {
  ArrowUp,
  ArrowDown
}

// Props
interface Props {
  project: TenderProject
  settings: GenerationSettings
}

const props = defineProps<Props>()

// Emits
interface Emits {
  (e: 'generation-completed', outline: string): void
  (e: 'proceed-to-content'): void
}

const emit = defineEmits<Emits>()

// Stores
const outlineStore = useOutlineStore()
const projectStore = useProjectStore()

// Computed properties
const stages = computed(() => outlineStore.stages)
const currentStage = computed(() => outlineStore.currentStage)
const isGenerating = computed(() => outlineStore.isGenerating)
const finalOutline = computed(() => outlineStore.finalOutline)
const error = computed(() => outlineStore.error)
const completedStagesCount = computed(() => outlineStore.completedStagesCount)
const progressPercentage = computed(() => outlineStore.progressPercentage)
const isAllStagesCompleted = computed(() => outlineStore.isAllStagesCompleted)
const hasError = computed(() => outlineStore.hasError)

// Methods
const retryStage = async (stageNumber: number) => {
  try {
    await outlineStore.retryStage(stageNumber, props.project, props.settings)
    ElMessage.success(`阶段${stageNumber}重试成功`)
  } catch (error) {
    ElMessage.error(`阶段${stageNumber}重试失败: ${(error as Error).message}`)
  }
}

const stopGeneration = () => {
  outlineStore.stopGeneration()
  ElMessage.info('已停止大纲生成')
}

const restartGeneration = async () => {
  try {
    await outlineStore.startGeneration(props.project, props.settings)
  } catch (error) {
    ElMessage.error(`重新开始生成失败: ${(error as Error).message}`)
  }
}

const copyStageResult = async (stage: any) => {
  try {
    const content = getStageContent(stage)
    if (!content) {
      ElMessage.warning('暂无内容可复制')
      return
    }
    await navigator.clipboard.writeText(content)
    ElMessage.success(`阶段${stage.id}结果已复制到剪贴板`)
  } catch (error) {
    ElMessage.error('复制失败，请手动选择文本复制')
  }
}

const copyFinalOutline = async () => {
  try {
    await navigator.clipboard.writeText(finalOutline.value)
    ElMessage.success('大纲已复制到剪贴板')
  } catch (error) {
    ElMessage.error('复制失败，请手动选择文本复制')
  }
}

const proceedToGeneration = () => {
  // 保存大纲到项目
  projectStore.updateProject(props.project.id, {
    outline: finalOutline.value,
    status: 'generating'
  })
  
  emit('generation-completed', finalOutline.value)
  emit('proceed-to-content')
  ElMessage.success('开始生成标书内容')
}

const expandAllStages = () => {
  outlineStore.expandAllStages()
}

const collapseAllStages = () => {
  outlineStore.collapseAllStages()
}

const formatExecutionTime = (milliseconds: number): string => {
  const seconds = Math.round(milliseconds / 1000)
  if (seconds < 60) {
    return `${seconds}秒`
  }
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}分${remainingSeconds}秒`
}

const toggleStageExpansion = (stageId: number) => {
  outlineStore.toggleStageExpansion(stageId)
}

const getStageContent = (stage: any): string => {
  return stage.result || stage.streamContent || ''
}

const getContentPreview = (stage: any): string => {
  const content = getStageContent(stage)
  if (!content) return '暂无内容'
  
  // 显示前150个字符作为预览
  const preview = content.length > 150 ? content.substring(0, 150) + '...' : content
  return preview.replace(/\n/g, ' ') // 将换行符替换为空格，使预览更紧凑
}
</script>

<style scoped>
.outline-generator {
  padding: 20px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.progress-overview {
  margin-bottom: 24px;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 6px;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.progress-header h3 {
  margin: 0;
  color: #303133;
  font-size: 16px;
  font-weight: 600;
}

.progress-stats {
  display: flex;
  gap: 16px;
  font-size: 14px;
  color: #606266;
}

.completed-count {
  font-weight: 600;
  color: #409eff;
}

.progress-percentage {
  font-weight: 600;
  color: #67c23a;
}

.total-progress {
  margin-top: 8px;
}

.stages-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stage-item {
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  overflow: hidden;
  transition: all 0.3s ease;
}

.stage-item.stage-current {
  border-color: #409eff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
}

.stage-item.stage-completed {
  border-color: #67c23a;
  background: #f0f9ff;
}

.stage-item.stage-error {
  border-color: #f56c6c;
  background: #fef0f0;
}

.stage-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 16px;
  background: #fff;
}

.stage-info {
  display: flex;
  gap: 12px;
  flex: 1;
}

.stage-icon {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
}

.pending-icon {
  color: #909399;
}

.processing-icon {
  color: #409eff;
  animation: spin 1s linear infinite;
}

.completed-icon {
  color: #67c23a;
}

.error-icon {
  color: #f56c6c;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.stage-title-info {
  flex: 1;
}

.stage-title {
  margin: 0 0 4px 0;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.stage-prompt {
  margin: 0;
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
}

.stage-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.execution-time {
  font-size: 12px;
  color: #909399;
}

.stage-content {
  border-top: 1px solid #e4e7ed;
  background: #fafafa;
}

.stage-error-content {
  padding: 16px;
}

.stage-result {
  padding: 16px;
}

.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.result-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.result-label {
  font-size: 12px;
  font-weight: 600;
  color: #606266;
}

.streaming-tag {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% { opacity: 1; }
  50% { opacity: 0.6; }
  100% { opacity: 1; }
}

.result-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.result-preview {
  background: #f8f9fa;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  padding: 12px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.result-preview:hover {
  background: #f0f2f5;
  border-color: #409eff;
}

.preview-text {
  font-size: 12px;
  line-height: 1.5;
  color: #606266;
  margin: 0;
}

.result-content {
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
}

.content-wrapper {
  max-height: 300px;
  overflow-y: auto;
}

.result-text {
  margin: 0;
  padding: 16px;
  font-size: 13px;
  line-height: 1.6;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-word;
}

.stage-progress {
  padding: 16px;
  border-top: 1px solid #e4e7ed;
  background: #f8f9fa;
}

.progress-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.progress-label {
  font-size: 12px;
  color: #606266;
  font-weight: 500;
}

.progress-percentage {
  font-size: 12px;
  color: #409eff;
  font-weight: 600;
}

.stage-progress-bar {
  margin-bottom: 8px;
}

.progress-status {
  font-size: 12px;
  color: #909399;
  text-align: center;
}

.final-outline {
  margin-top: 24px;
  padding: 20px;
  background: #f0f9ff;
  border: 1px solid #409eff;
  border-radius: 8px;
}

.outline-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.outline-header h3 {
  margin: 0;
  color: #303133;
  font-size: 16px;
  font-weight: 600;
}

.outline-actions {
  display: flex;
  gap: 8px;
}

.outline-content {
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  max-height: 400px;
  overflow-y: auto;
}

.outline-text {
  margin: 0;
  padding: 16px;
  font-size: 13px;
  line-height: 1.6;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-word;
}

.global-error {
  margin-top: 16px;
}

.action-buttons {
  margin-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.left-actions {
  display: flex;
  align-items: center;
}

.right-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>