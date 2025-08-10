<template>
  <div class="stepwise-tender-generator">
    <!-- 双栏布局主体 -->
    <div class="dual-panel-container">
      <!-- 左侧：多格式文档预览 -->
      <div class="left-panel">
        <div class="panel-header">
          <div class="panel-title">
            <el-icon class="title-icon"><Document /></el-icon>
            <span>文档预览</span>
          </div>
          <div class="panel-actions">
            <el-button size="small" type="text" @click="refreshDocument">
              <el-icon><Refresh /></el-icon>
            </el-button>
          </div>
        </div>
        <div class="document-viewer">
          <MultiFormatDocumentViewer 
            :document-url="documentUrl"
            :document-name="documentName"
            :file-type="fileType"
            :file-size="fileSize"
            :download-url="downloadUrl"
            :loading="documentLoading"
            @refresh="loadDocumentContent"
            @download="handleDocumentDownload"
            @load="handleDocumentLoad"
            @error="handleDocumentError"
          />
        </div>
      </div>

      <!-- 中间分隔线 -->
      <div class="panel-divider"></div>

      <!-- 右侧：Agent任务状态 -->
      <div class="right-panel">


        <div class="agent-output-area">
          <AgentTaskPanel 
            :tasks="agentTasks"
            :current-step="currentStep"
            :overall-progress="getOverallProgress()"
            :expanded-sections="expandedSections"
            @task-toggle="toggleSection"
            @start-generation="startGeneration"
            @retry-outline="retryOutlineGeneration"
            @retry-content="retryContentGeneration"
            @restart="restartProcess"
          />
        </div>
        
        <!-- 底部操作按钮区域 -->
        <div class="panel-footer">
          <el-button 
            v-if="currentStep === 'input'"
            type="primary" 
            size="large"
            @click="startGeneration"
            :loading="loading"
            :disabled="!projectForm.project_name || !projectForm.dataset_id"
            class="start-generation-btn"
          >
            <el-icon class="mr-2"><MagicStick /></el-icon>
            开始生成
          </el-button>
          
          <!-- 测试按钮 -->
          <el-button 
            type="success" 
            size="small"
            @click="simulateProgress"
            :disabled="isSimulating"
            class="test-btn"
          >
            {{ isSimulating ? '模拟中...' : '模拟进度' }}
          </el-button>
          
          <el-button 
            type="warning" 
            size="small"
            @click="resetProgress"
            class="test-btn"
          >
            重置状态
          </el-button>
        </div>
      </div>
    </div>

    <!-- 右下角状态恢复卡片 -->
    <div v-if="generationStore.canRestoreState()" class="restore-card">
      <div class="restore-card-content">
        <div class="restore-header">
          <el-icon class="restore-icon"><InfoFilled /></el-icon>
          <span class="restore-title">检测到之前的生成状态</span>
          <el-button 
            size="small" 
            type="text" 
            @click="dismissRestoreCard"
            class="close-btn"
          >
            <el-icon><Close /></el-icon>
          </el-button>
        </div>
        <div class="restore-description">
          {{ getRestoreDescription() }}
        </div>
        <div class="restore-actions">
          <el-button size="small" type="primary" @click="continueFromLastState">
            继续任务
          </el-button>
          <el-button size="small" @click="startFresh">
            重新开始
          </el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Document, MagicStick, Refresh, InfoFilled, Close } from '@element-plus/icons-vue'
import { backendAPIService } from '@/api/backend'
import { useGenerationStore } from '@/store/generation'
import MultiFormatDocumentViewer from './MultiFormatDocumentViewer.vue'
import AgentTaskPanel from './AgentTaskPanel.vue'

// 使用全局状态管理
const generationStore = useGenerationStore()

// 计算属性，从store获取状态
const currentStep = computed(() => generationStore.state.currentStep)
const projectForm = computed(() => generationStore.state.projectForm)
const loading = computed(() => generationStore.state.loading)
const outlineStatus = computed(() => generationStore.state.outlineStatus)
const contentStatus = computed(() => generationStore.state.contentStatus)
const outlineProgress = computed(() => generationStore.state.outlineProgress)
const contentProgress = computed(() => generationStore.state.contentProgress)

const editableOutline = computed(() => generationStore.state.editableOutline)

// 响应式数据
const documentUrl = ref('')
const documentName = ref('')
const fileType = ref('')
const fileSize = ref(0)
const downloadUrl = ref('')
const documentLoading = ref(true)
const expandedSections = reactive({
  outline: false,
  requirements: true,
  details: true
})

// 计算属性

const agentTasks = computed(() => [
  {
    id: 'requirements',
    title: '需求理解概况',
    description: '分析招标文件，理解项目需求',
    status: (outlineStatus.value === 'success' ? 'completed' : 
            outlineStatus.value === 'loading' ? 'processing' : 
            outlineStatus.value === 'error' ? 'error' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
    progress: outlineProgress.value,
    expanded: expandedSections.requirements,
    steps: [
      {
        id: 'read-document',
        description: '正在阅读上传的招标文件',
        status: (outlineProgress.value >= 20 ? 'completed' : outlineProgress.value > 0 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, outlineProgress.value * 5)),
        message: outlineProgress.value > 0 && outlineProgress.value < 20 ? `${Math.round(outlineProgress.value * 5)}%` : ''
      },
      {
        id: 'analyze-requirements',
        description: '正在分析招标公告和服务需求内容',
        status: (outlineProgress.value >= 40 ? 'completed' : outlineProgress.value > 20 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, (outlineProgress.value - 20) * 5)),
        message: outlineProgress.value > 20 && outlineProgress.value < 40 ? `${Math.round((outlineProgress.value - 20) * 5)}%` : ''
      },
      {
        id: 'understand-project',
        description: '正在理解项目概况和详细需求信息',
        status: (outlineProgress.value >= 60 ? 'completed' : outlineProgress.value > 40 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, (outlineProgress.value - 40) * 5)),
        message: outlineProgress.value > 40 && outlineProgress.value < 60 ? `${Math.round((outlineProgress.value - 40) * 5)}%` : ''
      },
      {
        id: 'understand-budget',
        description: '正在理解甲方单位及预算信息',
        status: (outlineProgress.value >= 80 ? 'completed' : outlineProgress.value > 60 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, (outlineProgress.value - 60) * 5)),
        message: outlineProgress.value > 60 && outlineProgress.value < 80 ? `${Math.round((outlineProgress.value - 60) * 5)}%` : ''
      },
      {
        id: 'integrate-info',
        description: '正在整合甲方信息、项目概况信息、项目详细信息等',
        status: (outlineProgress.value >= 100 ? 'completed' : outlineProgress.value > 80 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, (outlineProgress.value - 80) * 5)),
        message: outlineProgress.value > 80 && outlineProgress.value < 100 ? `${Math.round((outlineProgress.value - 80) * 5)}%` : ''
      }
    ],
    result: outlineStatus.value === 'success' ? getRequirementsSummary() : undefined
  },
  {
    id: 'details',
    title: '详细需求分析',
    description: '深入分析项目需求的重要程度',
    status: (contentStatus.value === 'success' ? 'completed' : 
            contentStatus.value === 'loading' ? 'processing' : 
            contentStatus.value === 'error' ? 'error' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
    progress: contentProgress.value,
    expanded: expandedSections.details,
    steps: [
      {
        id: 'analyze-content',
        description: '分析本次项目的招标需求内容',
        status: (contentProgress.value >= 25 ? 'completed' : contentProgress.value > 0 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, contentProgress.value * 4)),
        message: contentProgress.value > 0 && contentProgress.value < 25 ? `${Math.round(contentProgress.value * 4)}%` : ''
      },
      {
        id: 'organize-requirements',
        description: '正在整理本次项目的所有需求项',
        status: (contentProgress.value >= 50 ? 'completed' : contentProgress.value > 25 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, (contentProgress.value - 25) * 4)),
        message: contentProgress.value > 25 && contentProgress.value < 50 ? `${Math.round((contentProgress.value - 25) * 4)}%` : ''
      },
      {
        id: 'analyze-importance',
        description: '正在逐项分析需求项的重要程度',
        status: (contentProgress.value >= 75 ? 'completed' : contentProgress.value > 50 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, (contentProgress.value - 50) * 4)),
        message: contentProgress.value > 50 && contentProgress.value < 75 ? `${Math.round((contentProgress.value - 50) * 4)}%` : ''
      },
      {
        id: 'organize-results',
        description: '正在整理所有需求项的分析结果',
        status: (contentProgress.value >= 100 ? 'completed' : contentProgress.value > 75 ? 'processing' : 'pending') as 'pending' | 'processing' | 'completed' | 'error',
        progress: Math.min(100, Math.max(0, (contentProgress.value - 75) * 4)),
        message: contentProgress.value > 75 && contentProgress.value < 100 ? `${Math.round((contentProgress.value - 75) * 4)}%` : ''
      }
    ],
    result: contentStatus.value === 'success' ? getDetailsSummary() : undefined
  }
])

// 组件挂载时恢复状态
onMounted(() => {
  const restored = generationStore.restoreState()
  if (restored && generationStore.canRestoreState()) {
    ElMessage.success('已恢复之前的生成状态')
    
    // 如果有正在进行的任务，提示用户
    if (generationStore.hasActiveTask) {
      ElMessageBox.confirm(
        '检测到有正在进行的生成任务，是否继续等待？',
        '任务恢复',
        {
          confirmButtonText: '继续等待',
          cancelButtonText: '重新开始',
          type: 'warning'
        }
      ).catch(() => {
        // 用户选择重新开始，清除状态
        generationStore.clearState()
        ElMessage.info('已重置生成状态')
      })
    }
  }
  
  // 加载招标文档内容
  loadDocumentContent()
})

// 开始生成大纲
const startGeneration = async () => {
  try {
    generationStore.updateGeneralState({ loading: true })
    generationStore.updateCurrentStep('outline')
    generationStore.updateOutlineState({
      status: 'loading',
      progress: 0,
      message: '正在初始化...'
    })

    // 调用带进度的后端API
    const response = await backendAPIService.stepwiseStartWithProgress({
      project_name: projectForm.value.project_name,
      dataset_id: projectForm.value.dataset_id,
      document_id: projectForm.value.document_id
    }, (progress) => {
      // 实时更新进度
      generationStore.updateOutlineState({
        progress: progress.percentage,
        message: `${progress.stage}: ${progress.message}`
      })
      
      // 添加详细的阶段信息
      if (progress.details) {
        console.log('进度详情:', progress.details)
      }
      
      // 确保任务展开以显示进度
      if (progress.percentage > 0) {
        expandedSections.requirements = true
      }
    })

    if (response.success) {
      generationStore.updateOutlineState({
        status: 'success',
        progress: 100,
        message: '大纲生成完成！',
        generatedOutline: response.result,
        editableOutline: response.result
      })
      ElMessage.success('大纲生成成功！')
    } else {
      throw new Error('大纲生成失败')
    }
  } catch (error) {
    generationStore.updateOutlineState({ status: 'error' })
    generationStore.updateGeneralState({ errorMessage: (error as Error).message })
    ElMessage.error('大纲生成失败：' + (error as Error).message)
  } finally {
    generationStore.updateGeneralState({ loading: false })
  }
}

// 确认大纲，开始生成内容
const confirmOutline = async () => {
  try {
    generationStore.updateCurrentStep('content')
    generationStore.updateContentState({
      status: 'loading',
      progress: 0,
      message: '正在初始化内容生成...'
    })

    // 调用带进度的后端API
    const response = await backendAPIService.stepwiseContentWithProgress({
      project_name: projectForm.value.project_name,
      outline: editableOutline.value,
      settings: {
        length: projectForm.value.settings.length as 'short' | 'medium' | 'medium-long' | 'long' | 'extra-long',
        quality: projectForm.value.settings.quality as 'standard' | 'expert',
        includeImages: projectForm.value.settings.includeImages,
        imageQuality: projectForm.value.settings.imageQuality as 'standard' | 'high',
        includeTables: projectForm.value.settings.includeTables,
        tableStyle: projectForm.value.settings.tableStyle as 'simple' | 'professional'
      },
      dataset_id: projectForm.value.dataset_id,
      document_id: projectForm.value.document_id
    }, (progress) => {
      // 实时更新进度
      generationStore.updateContentState({
        progress: progress.percentage,
        message: `${progress.stage}: ${progress.message}`
      })
      
      // 添加详细的阶段信息
      if (progress.details) {
        console.log('内容生成进度详情:', progress.details)
      }
      
      // 确保任务展开以显示进度
      if (progress.percentage > 0) {
        expandedSections.details = true
      }
    })

    if (response.success) {
      generationStore.updateContentState({
        status: 'success',
        progress: 100,
        message: '标书内容生成完成！',
        generatedContent: response.result
      })
      ElMessage.success('标书内容生成成功！')
    } else {
      throw new Error('内容生成失败')
    }
  } catch (error) {
    generationStore.updateContentState({ status: 'error' })
    generationStore.updateGeneralState({ errorMessage: (error as Error).message })
    ElMessage.error('内容生成失败：' + (error as Error).message)
  }
}



// 重试操作
const retryOutlineGeneration = () => {
  startGeneration()
}

const retryContentGeneration = () => {
  confirmOutline()
}

// 重新开始
const restartProcess = () => {
  generationStore.clearState()
  ElMessage.info('已重置生成状态')
}



// 状态恢复相关方法
const getRestoreDescription = () => {
  const progressInfo = generationStore.getProgressInfo()
  if (progressInfo) {
    return `${progressInfo.stage} - ${progressInfo.message}`
  }
  return '可以继续之前未完成的生成任务'
}

const continueFromLastState = () => {
  ElMessage.success('已恢复到之前的生成状态')
  // 状态已经在onMounted中恢复，这里只需要提示
}

const startFresh = () => {
  generationStore.clearState()
  ElMessage.info('已重置，可以开始新的生成任务')
}

const dismissRestoreCard = () => {
  // 可以添加一个标志来隐藏卡片，或者直接清除状态
  generationStore.clearState()
}



// 切换章节展开/收起
const toggleSection = (section: string) => {
  if (section === 'outline') {
    expandedSections.outline = !expandedSections.outline
  } else if (section === 'requirements') {
    expandedSections.requirements = !expandedSections.requirements
  } else if (section === 'details') {
    expandedSections.details = !expandedSections.details
  }
}

// 加载招标文档内容
const loadDocumentContent = async () => {
  documentLoading.value = true
  
  try {
    // 从路由参数获取项目信息
    const route = useRoute()
    const projectId = route.query.projectId as string
    const projectName = route.query.projectName as string
    const fileName = route.query.fileName as string
    const fileTypeParam = route.query.fileType as string
    
    if (projectId && fileName) {
      // 使用实际的项目信息
      documentUrl.value = `/api/projects/${projectId}/document`
      documentName.value = fileName
      fileType.value = fileTypeParam || 'pdf'
      fileSize.value = 2048576 // 模拟文件大小
      downloadUrl.value = `/api/projects/${projectId}/download`
      
      // 更新项目表单信息
      generationStore.updateProjectForm({
        project_name: projectName || '未命名项目',
        dataset_id: projectId,
        document_id: projectId
      })
      
      documentLoading.value = false
      ElMessage.success('文档加载成功')
    } else {
      // 如果没有项目信息，使用默认的模拟数据
      const mockDocuments = [
        {
          url: '/api/documents/tender-doc.pdf',
          name: '招标文件.pdf',
          type: 'pdf',
          size: 2048576,
          downloadUrl: '/api/documents/tender-doc.pdf'
        },
        {
          url: '/api/documents/requirements.docx',
          name: '需求说明书.docx',
          type: 'docx',
          size: 1024000,
          downloadUrl: '/api/documents/requirements.docx'
        }
      ]
      
      const selectedDoc = mockDocuments[0]
      
      documentUrl.value = selectedDoc.url
      documentName.value = selectedDoc.name
      fileType.value = selectedDoc.type
      fileSize.value = selectedDoc.size
      downloadUrl.value = selectedDoc.downloadUrl
      
      documentLoading.value = false
      ElMessage.info('使用默认文档进行演示')
    }
  } catch (error) {
    documentLoading.value = false
    ElMessage.error('文档加载失败：' + (error as Error).message)
  }
}

// 刷新文档
const refreshDocument = () => {
  ElMessage.info('正在刷新文档...')
  loadDocumentContent()
}

// 处理文档下载
const handleDocumentDownload = () => {
  ElMessage.success('开始下载文档')
}

// 处理文档加载成功
const handleDocumentLoad = () => {
  ElMessage.success('文档预览加载成功')
}

// 处理文档加载错误
const handleDocumentError = (error: string) => {
  ElMessage.error('文档预览失败：' + error)
}

// 获取需求概况摘要
const getRequirementsSummary = () => {
  return `本项目为某单位副食品（水产肉类、禽蛋肉、水产品）供应项目，预算约为260万元，合同期限1年，可续签1次，总期限不超过2年。`
}

// 获取详细需求摘要
const getDetailsSummary = () => {
  return `通过行业理解和项目需求分析，根据甲方需求的关注程度将需求分为：关键需求、重要需求、一般需求。`
}



// 获取整体进度
const getOverallProgress = () => {
  if (currentStep.value === 'outline') {
    return outlineProgress.value * 0.5
  } else if (currentStep.value === 'content') {
    return 50 + contentProgress.value * 0.5
  }
  return 0
}

// 测试相关状态
const isSimulating = ref(false)

// 模拟进度更新
const simulateProgress = async () => {
  if (isSimulating.value) return
  
  isSimulating.value = true
  
  // 重置状态
  generationStore.updateCurrentStep('outline')
  generationStore.updateOutlineState({
    status: 'loading',
    progress: 0,
    message: '开始分析招标文档...'
  })
  
  // 确保任务展开
  expandedSections.requirements = true
  
  // 模拟第一个任务的进度
  for (let i = 0; i <= 100; i += 5) {
    await new Promise(resolve => setTimeout(resolve, 200))
    generationStore.updateOutlineState({
      progress: i,
      message: `正在分析招标文档... ${i}%`
    })
  }
  
  // 完成第一个任务
  generationStore.updateOutlineState({
    status: 'success',
    progress: 100,
    message: '需求理解概况完成！'
  })
  
  // 开始第二个任务
  await new Promise(resolve => setTimeout(resolve, 500))
  expandedSections.details = true
  
  generationStore.updateContentState({
    status: 'loading',
    progress: 0,
    message: '开始详细需求分析...'
  })
  
  // 模拟第二个任务的进度
  for (let i = 0; i <= 100; i += 8) {
    await new Promise(resolve => setTimeout(resolve, 300))
    generationStore.updateContentState({
      progress: i,
      message: `正在分析详细需求... ${i}%`
    })
  }
  
  // 完成第二个任务
  generationStore.updateContentState({
    status: 'success',
    progress: 100,
    message: '详细需求分析完成！'
  })
  
  isSimulating.value = false
  ElMessage.success('模拟完成！')
}

// 重置进度状态
const resetProgress = () => {
  generationStore.clearState()
  expandedSections.requirements = true
  expandedSections.details = true
  isSimulating.value = false
  ElMessage.info('状态已重置')
}
</script>

<style scoped>
.stepwise-tender-generator {
  height: 100vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  padding: 0;
  margin: 0;
  background: #f5f7fa;
  overflow: hidden;
}

.restore-notice {
  margin: 16px 20px;
  z-index: 100;
}

.restore-notice :deep(.el-alert) {
  border-radius: 12px;
  border: 1px solid #e4e7ed;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  background: #ffffff;
}

.restore-notice :deep(.el-alert__title) {
  font-weight: 600;
  color: #1a1a1a;
}

.restore-notice :deep(.el-alert__description) {
  color: #606266;
  margin-top: 8px;
}

.restore-actions {
  margin-top: 16px;
  display: flex;
  gap: 12px;
  justify-content: flex-start;
}

.restore-actions .el-button {
  border-radius: 8px;
  font-weight: 500;
  transition: all 0.3s ease;
}

.restore-actions .el-button--primary {
  background: linear-gradient(135deg, #409eff 0%, #67c23a 100%);
  border: none;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.3);
}

.restore-actions .el-button--primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.4);
}

.dual-panel-container {
  flex: 1;
  display: flex;
  min-height: 0;
  margin: 0;
  background: #ffffff;
  overflow: hidden;
  height: 100%;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(30px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.left-panel,
.right-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}

.left-panel {
  width: 50%;
  background: #ffffff;
  border-right: 1px solid #e4e7ed;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-divider {
  width: 1px;
  background: #e4e7ed;
  flex-shrink: 0;
}

.right-panel {
  width: 50%;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #e4e7ed;
}

.panel-title {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  color: #333333;
  font-size: 14px;
  font-weight: 600;
}

.title-icon {
  color: #409eff;
  font-size: 16px;
}

.panel-actions {
  display: flex;
  gap: 8px;
}

.document-viewer {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
  background: #ffffff;
}

.agent-output-area {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
  background: #ffffff;
}

.panel-footer {
  flex-shrink: 0;
  padding: 24px 32px;
  background: #ffffff;
  border-top: 1px solid #e4e7ed;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
}

.panel-footer::before {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.6) 50%, transparent 100%);
}

.start-generation-btn {
  min-width: 180px;
  height: 48px;
  font-size: 16px;
  font-weight: 600;
  border-radius: 8px;
  transition: all 0.3s ease;
}

.start-generation-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.start-generation-btn:active {
  transform: translateY(0);
}

.mr-2 {
  margin-right: 8px;
}

.test-btn {
  margin-left: 8px;
}

/* 响应式设计 */
@media (max-width: 1024px) {
  .stepwise-tender-generator {
    min-height: 100vh;
  }
  
  .dual-panel-container {
    flex-direction: column;
    margin: 12px;
    border-radius: 16px;
  }
  
  .left-panel,
  .right-panel {
    width: 100%;
    border-radius: 16px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  }
  
  .left-panel {
    min-height: 300px;
    max-height: 40vh;
    margin-bottom: 8px;
    border-radius: 16px;
  }
  
  .panel-divider {
    display: none;
  }
  
  .right-panel {
    flex: 1;
    min-height: 400px;
    border-radius: 16px;
  }
  
  .panel-footer {
    padding: 20px 24px;
  }
  
  .start-generation-btn {
    min-width: 160px;
    height: 44px;
    font-size: 15px;
  }
}

@media (max-width: 768px) {
  .dual-panel-container {
    margin: 8px;
    border-radius: 12px;
  }
  
  .panel-header {
    padding: 20px 24px;
  }
  
  .panel-title {
    font-size: 18px;
  }
  
  .title-icon {
    font-size: 20px;
  }
  
  .restore-notice {
    width: 95%;
    top: 8px;
  }
  
  .left-panel {
    min-height: 250px;
    max-height: 35vh;
  }
  
  .right-panel {
    min-height: 350px;
  }
  
  .panel-footer {
    padding: 16px 20px;
  }
  
  .start-generation-btn {
    min-width: 140px;
    height: 40px;
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .dual-panel-container {
    margin: 4px;
    border-radius: 8px;
  }
  
  .panel-header {
    padding: 16px 20px;
  }
  
  .panel-title {
    font-size: 16px;
  }
  
  .panel-footer {
    padding: 12px 16px;
  }
  
  .start-generation-btn {
    min-width: 120px;
    height: 36px;
    font-size: 13px;
  }
  
  .title-icon {
    font-size: 18px;
  }
  
  .left-panel {
    min-height: 200px;
    max-height: 30vh;
  }
  
  .right-panel {
    min-height: 300px;
  }
}
</style>