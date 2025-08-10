#!/usr/bin/env python3
"""
CrewAI标书生成系统启动脚本
"""

import uvicorn
import os
import sys
from pathlib import Path

# 添加项目根目录到Python路径
project_root = Path(__file__).parent
sys.path.insert(0, str(project_root))

from config.settings import settings

if __name__ == "__main__":
    # 创建必要的目录
    os.makedirs("logs", exist_ok=True)
    
    print(f"🚀 Starting {settings.__class__.__name__} CrewAI版")
    print(f"📡 Server will run on http://{settings.HOST}:{settings.PORT}")
    print(f"📚 API docs available at http://{settings.HOST}:{settings.PORT}/docs")
    print(f"🤖 AI Agents: Document Analyst, Outline Generator, Content Writer, Quality Reviewer")
    
    # 检查环境变量
    if not settings.DEEPSEEK_API_KEY or settings.DEEPSEEK_API_KEY == "sk-your-deepseek-api-key":
        print("⚠️  Warning: DEEPSEEK_API_KEY not configured properly")
    
    if not settings.RAGFLOW_API_KEY or settings.RAGFLOW_API_KEY == "ragflow-your-api-key":
        print("⚠️  Warning: RAGFLOW_API_KEY not configured properly")
    
    # 禁用reload避免监控.venv目录导致的无限重载
    reload_enabled = settings.DEBUG and not os.path.exists('.venv')
    
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=reload_enabled,
        log_level="info",
        access_log=True,
        reload_excludes=["*.log", ".venv/*", "logs/*", "*_result.txt"] if reload_enabled else None
    )