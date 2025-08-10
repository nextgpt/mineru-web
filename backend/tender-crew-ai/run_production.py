#!/usr/bin/env python3
"""
生产环境启动脚本 - 不启用文件监控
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
    
    print(f"🚀 Starting Tender CrewAI Production Server")
    print(f"📡 Server will run on http://{settings.HOST}:{settings.PORT}")
    print(f"📚 API docs available at http://{settings.HOST}:{settings.PORT}/docs")
    print(f"🤖 AI Agents: Document Analyst, Outline Generator, Content Writer, Quality Reviewer")
    print(f"🔧 Production mode: File watching disabled")
    
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=False,  # 生产环境禁用自动重载
        log_level="info",
        access_log=True,
        workers=1  # 可以根据需要调整worker数量
    )