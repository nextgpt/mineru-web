#!/bin/bash

# 标书生成系统 CrewAI版 - 快速设置脚本

echo "🚀 标书生成系统 CrewAI版 - 快速设置"
echo "=================================="

# 检查Python版本
python_version=$(python3 --version 2>/dev/null)
if [ $? -eq 0 ]; then
    echo "✅ Python版本: $python_version"
else
    echo "❌ 未找到Python3，请先安装Python 3.8+"
    exit 1
fi

# 检查pip
if command -v pip3 &> /dev/null; then
    echo "✅ pip3 已安装"
else
    echo "❌ 未找到pip3，请先安装pip"
    exit 1
fi

# 创建虚拟环境（可选）
read -p "是否创建虚拟环境？(y/n): " create_venv
if [ "$create_venv" = "y" ] || [ "$create_venv" = "Y" ]; then
    echo "📦 创建虚拟环境..."
    python3 -m venv venv
    source venv/bin/activate
    echo "✅ 虚拟环境已激活"
fi

# 安装依赖
echo "📦 安装依赖包..."
pip3 install -r requirements.txt

if [ $? -eq 0 ]; then
    echo "✅ 依赖包安装完成"
else
    echo "❌ 依赖包安装失败"
    exit 1
fi

# 检查环境配置文件
if [ ! -f ".env" ]; then
    echo "⚠️  未找到.env文件，复制示例配置..."
    cp .env.example .env
    echo "📝 请编辑.env文件，填入你的API密钥："
    echo "   - DEEPSEEK_API_KEY"
    echo "   - RAGFLOW_API_KEY"
    echo "   - RAGFLOW_BASE_URL"
fi

# 创建必要目录
mkdir -p logs
echo "✅ 创建日志目录"

echo ""
echo "🎉 设置完成！"
echo ""
echo "下一步："
echo "1. 编辑 .env 文件，配置你的API密钥"
echo "2. 确保RAGFlow服务正在运行"
echo "3. 运行 'python start.py' 启动服务"
echo "4. 访问 http://localhost:8000/docs 查看API文档"
echo ""
echo "测试命令："
echo "python test_crew.py"