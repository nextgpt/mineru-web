"""
标书生成系统CrewAI版本的主应用
"""

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn
import asyncio
import logging
from datetime import datetime
from typing import Dict, Any

from config.settings import settings
from api.models import (
    AnalysisRequest, OutlineRequest, ContentRequest, FullPipelineRequest,
    StepwiseRequest, OutlineConfirmationRequest, TaskResponse, HealthResponse
)
from tender_crew import TenderGenerationCrew
from tools.ragflow_tool import ragflow_dataset_tool

# 设置日志
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# 创建FastAPI应用
app = FastAPI(
    title="标书生成系统 CrewAI版",
    description="基于CrewAI的智能标书生成系统，使用AI Agent协作完成标书解读、大纲生成和内容撰写",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# 配置CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 初始化Crew
tender_crew = TenderGenerationCrew()

# 存储任务状态
running_tasks: Dict[str, Dict[str, Any]] = {}


@app.get("/")
async def root():
    """根路径"""
    return {
        "message": "标书生成系统 CrewAI版",
        "version": "2.0.0",
        "status": "running",
        "timestamp": datetime.now().isoformat(),
        "description": "基于CrewAI的AI Agent协作标书生成系统"
    }


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """健康检查"""
    try:
        # 检查RAGFlow连接
        ragflow_status = "connected"
        try:
            ragflow_info = ragflow_dataset_tool._run("list_datasets")
            if "错误" in ragflow_info or "失败" in ragflow_info:
                ragflow_status = "error"
        except Exception:
            ragflow_status = "disconnected"
        
        return HealthResponse(
            status="healthy",
            message="所有服务正常运行",
            services={
                "ragflow": ragflow_status,
                "crewai": "active",
                "agents": "ready"
            }
        )
        
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        raise HTTPException(status_code=503, detail="服务不可用")


@app.post("/api/analyze", response_model=TaskResponse)
async def analyze_document(request: AnalysisRequest, background_tasks: BackgroundTasks):
    """分析招标文档"""
    try:
        logger.info(f"开始分析文档: {request.project_name}")
        
        # 创建任务ID
        task_id = f"analysis_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{request.project_name}"
        
        # 初始化任务状态
        running_tasks[task_id] = {
            "status": "running",
            "type": "analysis",
            "project_name": request.project_name,
            "start_time": datetime.now().isoformat()
        }
        
        # 运行分析
        result = await tender_crew.run_analysis(
            dataset_id=request.dataset_id,
            document_id=request.document_id,
            project_name=request.project_name
        )
        
        # 更新任务状态
        running_tasks[task_id]["status"] = "completed" if result["success"] else "failed"
        running_tasks[task_id]["end_time"] = datetime.now().isoformat()
        running_tasks[task_id]["result"] = result
        
        return TaskResponse(**result)
        
    except Exception as e:
        logger.error(f"文档分析失败: {e}")
        raise HTTPException(status_code=500, detail=f"文档分析失败: {str(e)}")


@app.post("/api/outline", response_model=TaskResponse)
async def generate_outline(request: OutlineRequest, background_tasks: BackgroundTasks):
    """生成标书大纲"""
    try:
        logger.info(f"开始生成大纲: {request.project_name}")
        
        # 创建任务ID
        task_id = f"outline_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{request.project_name}"
        
        # 初始化任务状态
        running_tasks[task_id] = {
            "status": "running",
            "type": "outline",
            "project_name": request.project_name,
            "start_time": datetime.now().isoformat()
        }
        
        # 运行大纲生成
        result = await tender_crew.run_outline_generation(request.analysis_result)
        
        # 更新任务状态
        running_tasks[task_id]["status"] = "completed" if result["success"] else "failed"
        running_tasks[task_id]["end_time"] = datetime.now().isoformat()
        running_tasks[task_id]["result"] = result
        
        return TaskResponse(**result)
        
    except Exception as e:
        logger.error(f"大纲生成失败: {e}")
        raise HTTPException(status_code=500, detail=f"大纲生成失败: {str(e)}")


@app.post("/api/content", response_model=TaskResponse)
async def generate_content(request: ContentRequest, background_tasks: BackgroundTasks):
    """生成标书内容"""
    try:
        logger.info(f"开始生成内容: {request.project_name}")
        
        # 创建任务ID
        task_id = f"content_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{request.project_name}"
        
        # 初始化任务状态
        running_tasks[task_id] = {
            "status": "running",
            "type": "content",
            "project_name": request.project_name,
            "start_time": datetime.now().isoformat()
        }
        
        # 运行内容生成
        result = await tender_crew.run_content_generation(
            outline=request.outline,
            settings=request.settings.dict()
        )
        
        # 更新任务状态
        running_tasks[task_id]["status"] = "completed" if result["success"] else "failed"
        running_tasks[task_id]["end_time"] = datetime.now().isoformat()
        running_tasks[task_id]["result"] = result
        
        return TaskResponse(**result)
        
    except Exception as e:
        logger.error(f"内容生成失败: {e}")
        raise HTTPException(status_code=500, detail=f"内容生成失败: {str(e)}")


@app.post("/api/stepwise-start", response_model=TaskResponse)
async def start_stepwise_process(request: StepwiseRequest, background_tasks: BackgroundTasks):
    """开始分步骤流程：分析文档并生成大纲"""
    try:
        logger.info(f"开始分步骤流程: {request.project_name}")
        
        # 创建任务ID
        task_id = f"stepwise_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{request.project_name}"
        
        # 初始化任务状态
        running_tasks[task_id] = {
            "status": "running",
            "type": "stepwise_analysis_outline",
            "project_name": request.project_name,
            "start_time": datetime.now().isoformat()
        }
        
        # 步骤1：分析文档
        logger.info("步骤1：分析招标文档")
        analysis_result = await tender_crew.run_analysis(
            dataset_id=request.dataset_id,
            document_id=request.document_id,
            project_name=request.project_name
        )
        
        if not analysis_result["success"]:
            running_tasks[task_id]["status"] = "failed"
            running_tasks[task_id]["end_time"] = datetime.now().isoformat()
            running_tasks[task_id]["error"] = analysis_result["error"]
            return TaskResponse(**analysis_result, project_name=request.project_name)
        
        # 步骤2：生成大纲
        logger.info("步骤2：生成技术方案大纲")
        outline_result = await tender_crew.run_outline_generation(analysis_result["result"])
        
        if not outline_result["success"]:
            running_tasks[task_id]["status"] = "failed"
            running_tasks[task_id]["end_time"] = datetime.now().isoformat()
            running_tasks[task_id]["error"] = outline_result["error"]
            return TaskResponse(**outline_result, project_name=request.project_name)
        
        # 更新任务状态
        running_tasks[task_id]["status"] = "completed"
        running_tasks[task_id]["end_time"] = datetime.now().isoformat()
        running_tasks[task_id]["analysis_result"] = analysis_result["result"]
        running_tasks[task_id]["outline_result"] = outline_result["result"]
        
        # 返回大纲结果，等待用户确认
        return TaskResponse(
            success=True,
            result=outline_result["result"],
            type="stepwise_outline_ready",
            project_name=request.project_name
        )
        
    except Exception as e:
        logger.error(f"分步骤流程失败: {e}")
        raise HTTPException(status_code=500, detail=f"分步骤流程失败: {str(e)}")


@app.post("/api/stepwise-content", response_model=TaskResponse)
async def generate_stepwise_content(request: OutlineConfirmationRequest, background_tasks: BackgroundTasks):
    """分步骤流程：用户确认大纲后生成内容"""
    try:
        logger.info(f"开始生成标书内容: {request.project_name}")
        
        # 创建任务ID
        task_id = f"stepwise_content_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{request.project_name}"
        
        # 初始化任务状态
        running_tasks[task_id] = {
            "status": "running",
            "type": "stepwise_content",
            "project_name": request.project_name,
            "start_time": datetime.now().isoformat()
        }
        
        # 生成内容
        logger.info("基于确认的大纲生成详细内容")
        content_result = await tender_crew.run_content_generation(
            outline=request.outline,
            settings=request.settings.dict(),
            dataset_id=getattr(request, 'dataset_id', None),
            document_id=getattr(request, 'document_id', None)
        )
        
        # 更新任务状态
        running_tasks[task_id]["status"] = "completed" if content_result["success"] else "failed"
        running_tasks[task_id]["end_time"] = datetime.now().isoformat()
        running_tasks[task_id]["result"] = content_result
        
        return TaskResponse(**content_result)
        
    except Exception as e:
        logger.error(f"内容生成失败: {e}")
        raise HTTPException(status_code=500, detail=f"内容生成失败: {str(e)}")


@app.post("/api/full-pipeline", response_model=TaskResponse)
async def run_full_pipeline(request: FullPipelineRequest, background_tasks: BackgroundTasks):
    """运行完整的标书生成流水线"""
    try:
        logger.info(f"开始完整流水线: {request.project_name}")
        
        # 创建任务ID
        task_id = f"pipeline_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{request.project_name}"
        
        # 初始化任务状态
        running_tasks[task_id] = {
            "status": "running",
            "type": "full_pipeline",
            "project_name": request.project_name,
            "start_time": datetime.now().isoformat()
        }
        
        # 运行完整流水线
        result = await tender_crew.run_full_pipeline(
            dataset_id=request.dataset_id,
            document_id=request.document_id,
            project_name=request.project_name,
            settings=request.settings.dict()
        )
        
        # 更新任务状态
        running_tasks[task_id]["status"] = "completed" if result["success"] else "failed"
        running_tasks[task_id]["end_time"] = datetime.now().isoformat()
        running_tasks[task_id]["result"] = result
        
        return TaskResponse(**result)
        
    except Exception as e:
        logger.error(f"完整流水线执行失败: {e}")
        raise HTTPException(status_code=500, detail=f"完整流水线执行失败: {str(e)}")


@app.get("/api/tasks")
async def list_tasks():
    """获取任务列表"""
    return {
        "tasks": running_tasks,
        "total": len(running_tasks)
    }


@app.get("/api/tasks/{task_id}")
async def get_task_status(task_id: str):
    """获取任务状态"""
    if task_id not in running_tasks:
        raise HTTPException(status_code=404, detail="任务不存在")
    
    return running_tasks[task_id]


@app.get("/api/datasets")
async def list_datasets():
    """获取RAGFlow数据集列表"""
    try:
        result = ragflow_dataset_tool._run("list_datasets")
        return {
            "success": True,
            "data": result
        }
    except Exception as e:
        logger.error(f"获取数据集列表失败: {e}")
        raise HTTPException(status_code=500, detail=f"获取数据集列表失败: {str(e)}")


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level="info"
    )