"""
标书生成系统的主要Crew类
"""

from crewai import Crew, Process
from agents.tender_agents import TenderAgents
from tasks.tender_tasks import TenderTasks
from typing import Dict, Any, Optional
import logging

# 设置日志
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class TenderGenerationCrew:
    """标书生成Crew"""
    
    def __init__(self):
        self.agents = TenderAgents()
        self.tasks = TenderTasks()
    
    def create_analysis_crew(self, dataset_id: str, document_id: str = None, project_name: str = "招标项目") -> Crew:
        """创建文档分析Crew"""
        
        # 创建代理
        document_analyst = self.agents.document_analyst()
        
        # 创建任务
        analysis_task = self.tasks.analyze_document_task(dataset_id, document_id, project_name)
        analysis_task.agent = document_analyst
        
        # 创建Crew
        crew = Crew(
            agents=[document_analyst],
            tasks=[analysis_task],
            process=Process.sequential,
            verbose=True,
            memory=True
        )
        
        return crew
    
    def create_outline_crew(self) -> Crew:
        """创建大纲生成Crew"""
        
        # 创建代理
        outline_generator = self.agents.outline_generator()
        
        # 创建任务
        outline_task = self.tasks.generate_outline_task()
        outline_task.agent = outline_generator
        
        # 创建Crew
        crew = Crew(
            agents=[outline_generator],
            tasks=[outline_task],
            process=Process.sequential,
            verbose=True,
            memory=True
        )
        
        return crew
    
    def create_content_crew(self, settings: Dict[str, Any] = None, dataset_id: str = None, document_id: str = None) -> Crew:
        """创建内容生成Crew"""
        
        # 创建代理
        content_writer = self.agents.content_writer()
        
        # 创建任务
        content_task = self.tasks.write_content_task(settings=settings, dataset_id=dataset_id, document_id=document_id)
        content_task.agent = content_writer
        
        # 创建Crew
        crew = Crew(
            agents=[content_writer],
            tasks=[content_task],
            process=Process.sequential,
            verbose=True,
            memory=True
        )
        
        return crew
    
    def create_review_crew(self) -> Crew:
        """创建质量审核Crew"""
        
        # 创建代理
        quality_reviewer = self.agents.quality_reviewer()
        
        # 创建任务
        review_task = self.tasks.review_quality_task()
        review_task.agent = quality_reviewer
        
        # 创建Crew
        crew = Crew(
            agents=[quality_reviewer],
            tasks=[review_task],
            process=Process.sequential,
            verbose=True,
            memory=True
        )
        
        return crew
    
    def create_full_pipeline_crew(self, dataset_id: str, document_id: str = None, 
                                 project_name: str = "招标项目", 
                                 settings: Dict[str, Any] = None) -> Crew:
        """创建完整的标书生成流水线Crew"""
        
        # 创建所有代理
        document_analyst = self.agents.document_analyst()
        outline_generator = self.agents.outline_generator()
        content_writer = self.agents.content_writer()
        quality_reviewer = self.agents.quality_reviewer()
        
        # 创建所有任务
        analysis_task = self.tasks.analyze_document_task(dataset_id, document_id, project_name)
        analysis_task.agent = document_analyst
        
        outline_task = self.tasks.generate_outline_task()
        outline_task.agent = outline_generator
        
        content_task = self.tasks.write_content_task(settings=settings, dataset_id=dataset_id, document_id=document_id)
        content_task.agent = content_writer
        
        review_task = self.tasks.review_quality_task()
        review_task.agent = quality_reviewer
        
        # 创建完整的Crew
        crew = Crew(
            agents=[document_analyst, outline_generator, content_writer, quality_reviewer],
            tasks=[analysis_task, outline_task, content_task, review_task],
            process=Process.sequential,
            verbose=True,
            memory=True
        )
        
        return crew
    
    async def run_analysis(self, dataset_id: str, document_id: str = None, 
                          project_name: str = "招标项目") -> Dict[str, Any]:
        """运行文档分析"""
        try:
            logger.info(f"开始分析项目: {project_name}")
            
            crew = self.create_analysis_crew(dataset_id, document_id, project_name)
            result = crew.kickoff()
            
            logger.info("文档分析完成")
            return {
                "success": True,
                "result": str(result),
                "type": "analysis",
                "project_name": project_name
            }
            
        except Exception as e:
            logger.error(f"文档分析失败: {e}")
            return {
                "success": False,
                "error": str(e),
                "type": "analysis",
                "project_name": project_name
            }
    
    async def run_outline_generation(self, analysis_result: str) -> Dict[str, Any]:
        """运行大纲生成"""
        try:
            logger.info("开始生成大纲")
            
            # 创建大纲生成任务，直接传入分析结果
            outline_generator = self.agents.outline_generator()
            outline_task = self.tasks.generate_outline_task(analysis_result)
            outline_task.agent = outline_generator
            
            # 创建Crew
            crew = Crew(
                agents=[outline_generator],
                tasks=[outline_task],
                process=Process.sequential,
                verbose=True,
                memory=True
            )
            
            result = crew.kickoff()
            
            logger.info("大纲生成完成")
            return {
                "success": True,
                "result": str(result),
                "type": "outline"
            }
            
        except Exception as e:
            logger.error(f"大纲生成失败: {e}")
            return {
                "success": False,
                "error": str(e),
                "type": "outline"
            }
    
    async def run_content_generation(self, outline: str, settings: Dict[str, Any] = None, 
                                   dataset_id: str = None, document_id: str = None) -> Dict[str, Any]:
        """运行内容生成"""
        try:
            logger.info("开始生成内容")
            
            # 创建内容生成任务，传入大纲和数据源信息
            content_writer = self.agents.content_writer()
            content_task = self.tasks.write_content_task(outline, settings, dataset_id, document_id)
            content_task.agent = content_writer
            
            # 创建Crew
            crew = Crew(
                agents=[content_writer],
                tasks=[content_task],
                process=Process.sequential,
                verbose=True,
                memory=True
            )
            
            result = crew.kickoff()
            
            logger.info("内容生成完成")
            return {
                "success": True,
                "result": str(result),
                "type": "content"
            }
            
        except Exception as e:
            logger.error(f"内容生成失败: {e}")
            return {
                "success": False,
                "error": str(e),
                "type": "content"
            }
    
    async def run_full_pipeline(self, dataset_id: str, document_id: str = None,
                               project_name: str = "招标项目", 
                               settings: Dict[str, Any] = None) -> Dict[str, Any]:
        """运行完整的标书生成流水线"""
        try:
            logger.info(f"开始完整的标书生成流水线: {project_name}")
            
            crew = self.create_full_pipeline_crew(dataset_id, document_id, project_name, settings)
            result = crew.kickoff()
            
            logger.info("完整流水线执行完成")
            return {
                "success": True,
                "result": str(result),
                "type": "full_pipeline",
                "project_name": project_name
            }
            
        except Exception as e:
            logger.error(f"完整流水线执行失败: {e}")
            return {
                "success": False,
                "error": str(e),
                "type": "full_pipeline"
            }