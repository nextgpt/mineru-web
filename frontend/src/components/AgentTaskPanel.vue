<template>
  <div class="agent-task-panel">
    <!-- Agent任务执行阶段 -->
    <div class="tasks-container">
      <!-- 顶部标题 -->
      <div class="panel-title">
        <h2>技术/服务方案大纲确认并编辑</h2>
      </div>

      <!-- 任务大纲考虑过程 -->
      <div class="collapsible-section">
        <div class="section-header" @click="toggleSection('outline')">
          <el-icon class="section-icon"><Document /></el-icon>
          <span class="section-title">任务大纲考虑过程</span>
          <el-icon class="expand-icon" :class="{ expanded: expandedSections.outline }">
            <ArrowDown />
          </el-icon>
        </div>
      </div>

      <!-- 任务列表 -->
      <div class="task-list">
        <div 
          v-for="task in tasks" 
          :key="task.id"
          class="collapsible-section"
        >
          <!-- 任务标题和状态 -->
          <div class="section-header" @click="toggleSection(task.id)">
            <el-icon class="section-icon" :class="`status-${task.status}`">
              <Document v-if="task.id === 'requirements'" />
              <List v-else-if="task.id === 'details'" />
            </el-icon>
            <span class="section-title">{{ task.title }}</span>
            <div class="section-status">
              <el-icon v-if="task.status === 'completed'" class="success-icon">
                <Check />
              </el-icon>
              <el-icon v-else-if="task.status === 'error'" class="error-icon">
                <Close />
              </el-icon>
              <el-icon v-else-if="task.status === 'processing'" class="loading-icon rotating">
                <Loading />
              </el-icon>
            </div>
            <el-icon class="expand-icon" :class="{ expanded: expandedSections[task.id] }">
              <ArrowDown />
            </el-icon>
          </div>
          
          <!-- 任务进度详情 -->
          <div class="section-content" v-show="expandedSections[task.id]">
            <div class="steps-list">
              <div 
                v-for="step in getVisibleSteps(task)" 
                :key="step.id"
                class="step-item"
                :class="{ 'step-appear': step.status !== 'pending' }"
              >
                <div class="step-content">
                  <div class="step-bullet">•</div>
                  <div class="step-info">
                    <span class="step-text">{{ step.description }}</span>
                    <div class="step-progress">
                      <div class="progress-bar">
                        <div 
                          class="progress-fill" 
                          :class="{ 
                            'progress-active': step.status === 'processing',
                            'progress-completed': step.status === 'completed'
                          }"
                          :style="{ width: step.progress + '%' }"
                        ></div>
                      </div>
                      <span class="progress-percent">{{ Math.round(step.progress) }}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- 任务结果摘要 -->
            <div v-if="task.result && task.status === 'completed'" class="task-summary">
              <div class="summary-title">最终处理结果：</div>
              <div class="summary-content">{{ task.result }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部整体进度 -->
      <div class="overall-progress" v-if="isProcessing">
        <div class="progress-container">
          <div class="progress-header">
            <el-icon class="progress-loading rotating"><Loading /></el-icon>
            <div class="progress-text">
              <span class="progress-title">{{ getProgressTitle() }}</span>
              <span class="progress-description">{{ getProgressDescription() }}</span>
            </div>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar-large">
              <div class="progress-fill-large" :style="{ width: overallProgress + '%' }"></div>
            </div>
            <span class="progress-percentage">{{ Math.round(overallProgress) }}%</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { 
  Document, List, Loading, Check, Close, ArrowDown 
} from '@element-plus/icons-vue'

interface TaskStep {
  id: string
  description: string
  status: 'pending' | 'processing' | 'completed' | 'error'
  progress: number
  message?: string
}

interface AgentTask {
  id: string
  title: string
  description: string
  status: 'pending' | 'processing' | 'completed' | 'error'
  progress: number
  expanded: boolean
  steps: TaskStep[]
  result?: string
}

interface Props {
  tasks: AgentTask[]
  currentStep: string
  overallProgress: number
  expandedSections: Record<string, boolean>
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'task-toggle': [taskId: string]
  'start-generation': []
  'retry-outline': []
  'retry-content': []
  'restart': []
}>()

const toggleSection = (sectionId: string) => {
  emit('task-toggle', sectionId)
}

const isProcessing = computed(() => {
  return props.tasks.some(task => task.status === 'processing')
})

const getProgressTitle = () => {
  const processingTask = props.tasks.find(task => task.status === 'processing')
  if (processingTask) {
    return '正在生成方案大纲...'
  }
  return '处理中...'
}

const getProgressDescription = () => {
  return '大纲生成需要5分钟左右，请耐心等待'
}

// 获取应该显示的步骤（只显示已开始或已完成的步骤）
const getVisibleSteps = (task: AgentTask) => {
  const visibleSteps = []
  
  for (let i = 0; i < task.steps.length; i++) {
    const step = task.steps[i]
    
    // 如果步骤已经开始（progress > 0）或已完成，则显示
    if (step.status === 'processing' || step.status === 'completed' || step.progress > 0) {
      visibleSteps.push(step)
    } else {
      // 如果当前步骤还没开始，但前面的步骤都已完成，则也显示当前步骤
      const allPreviousCompleted = task.steps.slice(0, i).every(prevStep => 
        prevStep.status === 'completed' || prevStep.progress >= 100
      )
      
      if (allPreviousCompleted && visibleSteps.length > 0) {
        visibleSteps.push(step)
      }
      
      // 一旦遇到未开始的步骤，就停止添加后续步骤
      break
    }
  }
  
  return visibleSteps
}
</script>

<style scoped>
.agent-task-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
}



.tasks-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
}

/* 顶部标题 */
.panel-title {
  padding: 20px 24px;
  text-align: center;
  border-bottom: 1px solid #f0f0f0;
  background: #ffffff;
}

.panel-title h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333333;
}

/* 任务列表 */
.task-list {
  flex: 1;
  overflow: auto;
  padding: 0;
}

/* 可折叠区块 */
.collapsible-section {
  border-bottom: 1px solid #f0f0f0;
}

.section-header {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  background: #ffffff;
  transition: background-color 0.2s ease;
}

.section-header:hover {
  background: #f8f9fa;
}

.section-icon {
  font-size: 16px;
  color: #8b5cf6;
  
  &.status-pending {
    color: #909399;
  }
  
  &.status-processing {
    color: #8b5cf6;
  }
  
  &.status-completed {
    color: #52c41a;
  }
  
  &.status-error {
    color: #f56c6c;
  }
}

.section-title {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  color: #333333;
}

.section-status {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
}

.success-icon {
  color: #52c41a;
  font-size: 14px;
}

.error-icon {
  color: #f56c6c;
  font-size: 14px;
}

.loading-icon {
  color: #8b5cf6;
  font-size: 14px;
}

.expand-icon {
  font-size: 14px;
  color: #999999;
  transition: transform 0.3s ease;
  
  &.expanded {
    transform: rotate(180deg);
  }
}

/* 区块内容 */
.section-content {
  padding: 0 20px 16px 20px;
  background: #fafafa;
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 步骤列表 */
.steps-list {
  margin: 0;
}

.step-item {
  margin-bottom: 12px;
  opacity: 0.6;
  transform: translateY(10px);
  transition: all 0.5s ease;
}

.step-item.step-appear {
  opacity: 1;
  transform: translateY(0);
  animation: stepAppear 0.6s ease-out;
}

@keyframes stepAppear {
  from {
    opacity: 0;
    transform: translateY(20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.step-content {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.step-bullet {
  color: #8b5cf6;
  font-weight: bold;
  font-size: 14px;
  margin-top: 2px;
  min-width: 12px;
}

.step-info {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.step-text {
  flex: 1;
  font-size: 13px;
  color: #666666;
  line-height: 1.4;
}

.step-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 140px;
}

.progress-bar {
  width: 100px;
  height: 4px;
  background: #f0f0f0;
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 0.3s ease;
  position: relative;
  
  &.progress-active {
    background: linear-gradient(90deg, #8b5cf6 0%, #a855f7 100%);
  }
  
  &.progress-completed {
    background: linear-gradient(90deg, #52c41a 0%, #73d13d 100%);
  }
}

.progress-fill::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
  animation: shimmer 2s ease-in-out infinite;
}

@keyframes shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}

.progress-percent {
  font-size: 12px;
  font-weight: 600;
  color: #8b5cf6;
  min-width: 32px;
  text-align: right;
}

/* 任务摘要 */
.task-summary {
  margin-top: 16px;
  padding: 12px;
  background: #ffffff;
  border-radius: 6px;
  border: 1px solid #e8e8e8;
}

.summary-title {
  font-size: 12px;
  font-weight: 600;
  color: #333333;
  margin-bottom: 6px;
}

.summary-content {
  font-size: 12px;
  color: #666666;
  line-height: 1.4;
}

/* 底部整体进度 */
.overall-progress {
  padding: 16px 20px;
  background: #f3f4f6;
  border-top: 1px solid #e8e8e8;
}

.progress-container {
  max-width: 100%;
}

.progress-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.progress-loading {
  color: #8b5cf6;
  font-size: 16px;
}

.progress-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.progress-title {
  font-size: 14px;
  font-weight: 600;
  color: #333333;
}

.progress-description {
  font-size: 12px;
  color: #999999;
}

.progress-bar-container {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-bar-large {
  flex: 1;
  height: 6px;
  background: #e8e8e8;
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill-large {
  height: 100%;
  background: linear-gradient(90deg, #8b5cf6 0%, #a855f7 100%);
  border-radius: 3px;
  transition: width 0.3s ease;
  position: relative;
}

.progress-fill-large::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
  animation: shimmer 2s ease-in-out infinite;
}

.progress-percentage {
  font-size: 14px;
  font-weight: 600;
  color: #8b5cf6;
  min-width: 32px;
  text-align: right;
}

/* 动画 */
@keyframes rotating {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.rotating {
  animation: rotating 2s linear infinite;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .panel-title {
    padding: 16px 20px;
  }
  
  .panel-title h2 {
    font-size: 15px;
  }
  
  .section-header {
    padding: 14px 16px;
  }
  
  .section-content {
    padding: 0 16px 14px 16px;
  }
  
  .overall-progress {
    padding: 14px 16px;
  }
  
  .step-info {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  
  .step-progress {
    min-width: auto;
    width: 100%;
  }
  
  .progress-bar {
    width: 120px;
  }
}

@media (max-width: 480px) {
  .section-header {
    padding: 12px 14px;
    gap: 8px;
  }
  
  .section-title {
    font-size: 13px;
  }
  
  .section-content {
    padding: 0 14px 12px 14px;
  }
  
  .step-text {
    font-size: 12px;
  }
  
  .progress-bar {
    width: 80px;
  }
  
  .progress-percent {
    font-size: 11px;
  }
  
  .overall-progress {
    padding: 12px 14px;
  }
  
  .progress-title {
    font-size: 13px;
  }
  
  .progress-description {
    font-size: 11px;
  }
}
</style>