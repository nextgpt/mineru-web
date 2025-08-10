import { defineStore } from 'pinia'
import { ref, reactive } from 'vue'

export interface GenerationState {
  // 当前步骤
  currentStep: 'input' | 'outline' | 'content'
  
  // 项目表单数据
  projectForm: {
    project_name: string
    dataset_id: string
    document_id: string
    settings: {
      length: string
      quality: string
      includeImages: boolean
      imageQuality: string
      includeTables: boolean
      tableStyle: string
    }
  }
  
  // 大纲生成状态
  outlineStatus: 'idle' | 'loading' | 'success' | 'error'
  outlineProgress: number
  outlineMessage: string
  generatedOutline: string
  editableOutline: string
  isEditingOutline: boolean
  
  // 内容生成状态
  contentStatus: 'idle' | 'loading' | 'success' | 'error'
  contentProgress: number
  contentMessage: string
  generatedContent: string
  
  // 通用状态
  loading: boolean
  errorMessage: string
  
  // 生成任务ID（用于恢复状态）
  taskId: string | null
  
  // 最后更新时间
  lastUpdated: number
}

export const useGenerationStore = defineStore('generation', () => {
  // 状态数据
  const state = reactive<GenerationState>({
    currentStep: 'input',
    projectForm: {
      project_name: '测试项目',
      dataset_id: '98b0d204727b11f0bf8eeed892cd7f54',
      document_id: '6f831ff472e911f0900aeed892cd7f54',
      settings: {
        length: 'medium',
        quality: 'expert',
        includeImages: false,
        imageQuality: 'standard',
        includeTables: true,
        tableStyle: 'professional'
      }
    },
    outlineStatus: 'idle',
    outlineProgress: 0,
    outlineMessage: '',
    generatedOutline: '',
    editableOutline: '',
    isEditingOutline: false,
    contentStatus: 'idle',
    contentProgress: 0,
    contentMessage: '',
    generatedContent: '',
    loading: false,
    errorMessage: '',
    taskId: null,
    lastUpdated: 0
  })

  // 是否有正在进行的任务
  const hasActiveTask = ref(false)

  // 保存状态到localStorage
  const saveState = () => {
    try {
      const stateToSave = {
        ...state,
        lastUpdated: Date.now()
      }
      localStorage.setItem('generation_state', JSON.stringify(stateToSave))
    } catch (error) {
      console.error('Failed to save generation state:', error)
    }
  }

  // 从localStorage恢复状态
  const restoreState = () => {
    try {
      const savedState = localStorage.getItem('generation_state')
      if (savedState) {
        const parsedState = JSON.parse(savedState)
        
        // 检查状态是否过期（超过1小时）
        const oneHour = 60 * 60 * 1000
        if (Date.now() - parsedState.lastUpdated < oneHour) {
          Object.assign(state, parsedState)
          
          // 如果有正在进行的任务，设置标志
          if (state.outlineStatus === 'loading' || state.contentStatus === 'loading') {
            hasActiveTask.value = true
          }
          
          return true
        } else {
          // 状态过期，清除
          clearState()
          return false
        }
      }
    } catch (error) {
      console.error('Failed to restore generation state:', error)
      clearState()
    }
    return false
  }

  // 清除状态
  const clearState = () => {
    localStorage.removeItem('generation_state')
    // 重置为初始状态
    Object.assign(state, {
      currentStep: 'input',
      outlineStatus: 'idle',
      outlineProgress: 0,
      outlineMessage: '',
      generatedOutline: '',
      editableOutline: '',
      isEditingOutline: false,
      contentStatus: 'idle',
      contentProgress: 0,
      contentMessage: '',
      generatedContent: '',
      loading: false,
      errorMessage: '',
      taskId: null,
      lastUpdated: 0
    })
    hasActiveTask.value = false
  }

  // 更新项目表单
  const updateProjectForm = (formData: Partial<GenerationState['projectForm']>) => {
    Object.assign(state.projectForm, formData)
    saveState()
  }

  // 更新当前步骤
  const updateCurrentStep = (step: GenerationState['currentStep']) => {
    state.currentStep = step
    saveState()
  }

  // 更新大纲状态
  const updateOutlineState = (updates: Partial<{
    status: GenerationState['outlineStatus']
    progress: number
    message: string
    generatedOutline: string
    editableOutline: string
    isEditing: boolean
  }>) => {
    if (updates.status !== undefined) state.outlineStatus = updates.status
    if (updates.progress !== undefined) state.outlineProgress = updates.progress
    if (updates.message !== undefined) state.outlineMessage = updates.message
    if (updates.generatedOutline !== undefined) state.generatedOutline = updates.generatedOutline
    if (updates.editableOutline !== undefined) state.editableOutline = updates.editableOutline
    if (updates.isEditing !== undefined) state.isEditingOutline = updates.isEditing
    
    // 如果开始或结束生成，更新活跃任务标志
    if (updates.status === 'loading') {
      hasActiveTask.value = true
    } else if (updates.status === 'success' || updates.status === 'error') {
      hasActiveTask.value = state.contentStatus === 'loading'
    }
    
    saveState()
  }

  // 更新内容状态
  const updateContentState = (updates: Partial<{
    status: GenerationState['contentStatus']
    progress: number
    message: string
    generatedContent: string
  }>) => {
    if (updates.status !== undefined) state.contentStatus = updates.status
    if (updates.progress !== undefined) state.contentProgress = updates.progress
    if (updates.message !== undefined) state.contentMessage = updates.message
    if (updates.generatedContent !== undefined) state.generatedContent = updates.generatedContent
    
    // 如果开始或结束生成，更新活跃任务标志
    if (updates.status === 'loading') {
      hasActiveTask.value = true
    } else if (updates.status === 'success' || updates.status === 'error') {
      hasActiveTask.value = state.outlineStatus === 'loading'
    }
    
    saveState()
  }

  // 更新通用状态
  const updateGeneralState = (updates: Partial<{
    loading: boolean
    errorMessage: string
    taskId: string | null
  }>) => {
    if (updates.loading !== undefined) state.loading = updates.loading
    if (updates.errorMessage !== undefined) state.errorMessage = updates.errorMessage
    if (updates.taskId !== undefined) state.taskId = updates.taskId
    
    saveState()
  }

  // 检查是否可以恢复状态
  const canRestoreState = () => {
    return state.currentStep !== 'input' || 
           state.outlineStatus !== 'idle' || 
           state.contentStatus !== 'idle' ||
           state.generatedOutline !== '' ||
           state.generatedContent !== ''
  }

  // 获取当前生成进度信息
  const getProgressInfo = () => {
    if (state.outlineStatus === 'loading') {
      return {
        stage: '大纲生成中',
        progress: state.outlineProgress,
        message: state.outlineMessage
      }
    } else if (state.contentStatus === 'loading') {
      return {
        stage: '内容生成中',
        progress: state.contentProgress,
        message: state.contentMessage
      }
    } else if (state.outlineStatus === 'success' && state.contentStatus === 'idle') {
      return {
        stage: '等待确认大纲',
        progress: 50,
        message: '大纲已生成，等待用户确认'
      }
    } else if (state.contentStatus === 'success') {
      return {
        stage: '生成完成',
        progress: 100,
        message: '标书内容生成完成'
      }
    }
    return null
  }

  return {
    // 状态
    state,
    hasActiveTask,
    
    // 方法
    saveState,
    restoreState,
    clearState,
    updateProjectForm,
    updateCurrentStep,
    updateOutlineState,
    updateContentState,
    updateGeneralState,
    canRestoreState,
    getProgressInfo
  }
})