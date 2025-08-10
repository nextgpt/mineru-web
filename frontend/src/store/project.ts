import { defineStore } from 'pinia'
import { 
  type TenderProject, 
  type ProjectManagerState, 
  type ViewMode, 
  type UserPreferences
} from '@/types/tender'
import { LocalStorageService } from '@/utils/storage'
import { ragflowService } from '@/api/ragflow'

export const useProjectStore = defineStore('project', {
  state: (): ProjectManagerState => ({
    projects: [],
    viewMode: 'card',
    loading: false,
    pagination: {
      page: 1,
      pageSize: 20,
      total: 0
    },
    searchKeyword: '',
    selectedProject: undefined
  }),

  getters: {
    // 过滤后的项目列表
    filteredProjects(): TenderProject[] {
      if (!this.searchKeyword) {
        return this.projects
      }
      const keyword = this.searchKeyword.toLowerCase()
      return this.projects.filter(project => 
        project.name.toLowerCase().includes(keyword) ||
        project.fileName.toLowerCase().includes(keyword)
      )
    },

    // 分页后的项目列表
    paginatedProjects(): TenderProject[] {
      const filtered = this.filteredProjects
      const start = (this.pagination.page - 1) * this.pagination.pageSize
      const end = start + this.pagination.pageSize
      return filtered.slice(start, end)
    },

    // 按状态分组的项目
    projectsByStatus(): Record<string, TenderProject[]> {
      return this.projects.reduce((acc, project) => {
        if (!acc[project.status]) {
          acc[project.status] = []
        }
        acc[project.status].push(project)
        return acc
      }, {} as Record<string, TenderProject[]>)
    },

    // 最近修改的项目
    recentProjects(): TenderProject[] {
      return [...this.projects]
        .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime())
        .slice(0, 5)
    }
  },

  actions: {
    // 加载所有项目
    async loadProjects() {
      this.loading = true
      try {
        console.log('[PROJECT] Loading projects from RAGFLOW and local storage...')
        
        // 1. 从本地存储加载项目
        const localProjects = LocalStorageService.getAllProjects()
        console.log('[PROJECT] Loaded from local storage:', localProjects.length, 'projects')
        
        // 2. 从RAGFLOW获取文档列表
        const ragflowResult = await ragflowService.getDocuments(1, 100) // 获取前100个文档
        
        if (ragflowResult.status === 'success' && ragflowResult.data) {
          console.log('[PROJECT] Loaded from RAGFLOW:', ragflowResult.data.documents.length, 'documents')
          
          // 3. 将RAGFLOW文档转换为项目格式
          const ragflowProjects = ragflowResult.data.documents.map(doc => {
            // 检查本地是否已有此项目
            const existingProject = localProjects.find(p => p.documentId === doc.id)
            
            if (existingProject) {
              // 更新现有项目的状态
              return {
                ...existingProject,
                fileName: doc.name,
                lastModified: doc.update_time || existingProject.lastModified,
                status: this.getProjectStatusFromDocument(doc)
              }
            } else {
              // 创建新项目
              return this.createProjectFromDocument(doc)
            }
          })
          
          // 4. 合并项目列表（去重）
          const projectMap = new Map<string, TenderProject>()
          
          // 先添加RAGFLOW项目
          ragflowProjects.forEach(project => {
            projectMap.set(project.id, project)
          })
          
          // 再添加本地项目（如果RAGFLOW中没有对应文档）
          localProjects.forEach(project => {
            if (!project.documentId || !projectMap.has(project.id)) {
              projectMap.set(project.id, project)
            }
          })
          
          this.projects = Array.from(projectMap.values())
          console.log('[PROJECT] Final merged projects:', this.projects.length)
          
          // 5. 更新本地存储
          this.projects.forEach(project => {
            LocalStorageService.saveProject(project)
          })
          
        } else {
          console.warn('[PROJECT] Failed to load from RAGFLOW, using local projects only:', ragflowResult.message)
          this.projects = localProjects
        }
        
        this.updatePagination()
      } catch (error) {
        console.error('[PROJECT] Failed to load projects:', error)
        // 出错时回退到本地存储
        this.projects = LocalStorageService.getAllProjects()
        this.updatePagination()
      } finally {
        this.loading = false
      }
    },

    // 添加项目
    addProject(project: TenderProject) {
      this.projects.unshift(project)
      LocalStorageService.saveProject(project)
      this.updatePagination()
    },

    // 更新项目
    updateProject(id: string, updates: Partial<TenderProject>) {
      const index = this.projects.findIndex(p => p.id === id)
      if (index >= 0) {
        this.projects[index] = { ...this.projects[index], ...updates }
        LocalStorageService.updateProject(id, updates)
        
        // 如果更新的是当前选中的项目，也更新选中状态
        if (this.selectedProject?.id === id) {
          this.selectedProject = this.projects[index]
        }
      }
    },

    // 删除项目
    deleteProject(id: string) {
      this.projects = this.projects.filter(p => p.id !== id)
      LocalStorageService.deleteProject(id)
      this.updatePagination()
      
      // 如果删除的是当前选中的项目，清除选中状态
      if (this.selectedProject?.id === id) {
        this.selectedProject = undefined
      }
    },

    // 选择项目
    selectProject(project: TenderProject) {
      this.selectedProject = project
    },

    // 清除选择
    clearSelection() {
      this.selectedProject = undefined
    },

    // 设置视图模式
    setViewMode(mode: ViewMode) {
      this.viewMode = mode
      this.saveUserPreferences()
    },

    // 设置搜索关键词
    setSearchKeyword(keyword: string) {
      this.searchKeyword = keyword
      this.pagination.page = 1 // 重置到第一页
      this.updatePagination()
    },

    // 设置分页
    setPagination(page: number, pageSize?: number) {
      this.pagination.page = page
      if (pageSize) {
        this.pagination.pageSize = pageSize
      }
      this.updatePagination()
    },

    // 更新分页信息
    updatePagination() {
      this.pagination.total = this.filteredProjects.length
    },

    // 批量删除项目
    deleteMultipleProjects(ids: string[]) {
      this.projects = this.projects.filter(p => !ids.includes(p.id))
      ids.forEach(id => LocalStorageService.deleteProject(id))
      this.updatePagination()
      
      // 如果删除的项目中包含当前选中的项目，清除选中状态
      if (this.selectedProject && ids.includes(this.selectedProject.id)) {
        this.selectedProject = undefined
      }
    },

    // 导出项目数据
    exportProjects(): string {
      return LocalStorageService.exportProjects()
    },

    // 导入项目数据
    async importProjects(jsonData: string): Promise<{ success: boolean; message: string }> {
      const result = LocalStorageService.importProjects(jsonData)
      if (result.success) {
        await this.loadProjects()
      }
      return result
    },

    // 清理过期项目
    cleanupExpiredProjects(daysToKeep: number = 30): number {
      const removedCount = LocalStorageService.cleanupExpiredData(daysToKeep)
      if (removedCount > 0) {
        this.loadProjects()
      }
      return removedCount
    },

    // 保存用户偏好设置
    saveUserPreferences() {
      const preferences: Partial<UserPreferences> = {
        viewMode: this.viewMode
      }
      LocalStorageService.saveSettings({ userPreferences: preferences })
    },

    // 加载用户偏好设置
    loadUserPreferences() {
      const settings = LocalStorageService.getSettings()
      const preferences = settings.userPreferences as UserPreferences
      
      if (preferences) {
        if (preferences.viewMode) {
          this.viewMode = preferences.viewMode
        }
      }
    },

    // 获取项目统计信息
    getProjectStats() {
      const total = this.projects.length
      const byStatus = this.projectsByStatus
      
      return {
        total,
        uploading: byStatus.uploading?.length || 0,
        parsing: byStatus.parsing?.length || 0,
        ready: byStatus.ready?.length || 0,
        generating: byStatus.generating?.length || 0,
        completed: byStatus.completed?.length || 0,
        error: byStatus.error?.length || 0
      }
    },

    // 从RAGFLOW文档创建项目
    createProjectFromDocument(doc: any): TenderProject {
      const now = new Date().toISOString()
      
      return {
        id: `ragflow_${doc.id}`, // 使用前缀避免ID冲突
        name: this.extractProjectName(doc.name),
        fileName: doc.name,
        documentId: doc.id,
        status: this.getProjectStatusFromDocument(doc),
        uploadTime: doc.create_time || now,
        lastModified: doc.update_time || now,
        fileSize: doc.size || 0,
        settings: {
          length: 'medium',
          quality: 'standard',
          includeImages: true,
          imageQuality: 'standard',
          includeTables: true,
          tableStyle: 'professional'
        }
      }
    },

    // 从文档名提取项目名
    extractProjectName(fileName: string): string {
      // 移除文件扩展名
      const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '')
      
      // 如果名称太长，截取前50个字符
      if (nameWithoutExt.length > 50) {
        return nameWithoutExt.substring(0, 50) + '...'
      }
      
      return nameWithoutExt
    },

    // 根据RAGFLOW文档状态确定项目状态
    getProjectStatusFromDocument(doc: any): TenderProject['status'] {
      const runStatus = doc.run || 'UNSTART'
      const progress = doc.progress || 0
      
      switch (runStatus) {
        case 'UNSTART':
          return 'uploading'
        case 'RUNNING':
          return progress < 100 ? 'parsing' : 'ready'
        case 'DONE':
        case '1':
          return 'ready'
        case 'FAIL':
        case '-1':
          return 'error'
        default:
          return 'ready'
      }
    },

    // 获取文件类型
    getFileType(fileName: string): string {
      const ext = fileName.toLowerCase().split('.').pop()
      switch (ext) {
        case 'pdf':
          return 'PDF'
        case 'doc':
        case 'docx':
          return 'Word'
        case 'txt':
          return 'Text'
        case 'md':
          return 'Markdown'
        default:
          return 'Unknown'
      }
    },

    // 刷新项目列表（重新从RAGFLOW加载）
    async refreshProjects() {
      console.log('[PROJECT] Refreshing projects from RAGFLOW...')
      await this.loadProjects()
    },

    // 同步单个项目到RAGFLOW
    async syncProjectToRAGFlow(project: TenderProject) {
      if (!project.documentId) {
        console.warn('[PROJECT] Project has no documentId, cannot sync to RAGFLOW')
        return
      }

      try {
        // 这里可以添加更新RAGFLOW文档信息的逻辑
        console.log('[PROJECT] Syncing project to RAGFLOW:', project.id)
        // 暂时只更新本地存储
        LocalStorageService.saveProject(project)
      } catch (error) {
        console.error('[PROJECT] Failed to sync project to RAGFLOW:', error)
        throw error
      }
    }
  }
})