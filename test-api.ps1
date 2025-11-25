# API 测试脚本
# 用于测试问卷系统的后端 API

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "问卷系统 API 测试" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:3000/api"

# 1. 健康检查
Write-Host "1. 测试健康检查端点..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$baseUrl/health" -Method Get
    Write-Host "✅ 健康检查成功" -ForegroundColor Green
    Write-Host "   MongoDB 状态: $($health.mongodb)" -ForegroundColor Gray
} catch {
    Write-Host "❌ 健康检查失败: $_" -ForegroundColor Red
    exit 1
}
Write-Host ""

# 2. 提交测试数据
Write-Host "2. 提交测试问卷数据..." -ForegroundColor Yellow
$testData = @{
    scaleId = "GAD7"
    scaleName = "GAD-7(7题)"
    answers = @(1, 2, 1, 2, 1, 2, 1)
    score = 10
    interpretation = @{
        level = "中度焦虑"
        text = "可能存在中度焦虑，建议关注并采取放松与支持性措施。"
    }
    userId = "test_user_001"
}
$testSubmission = $testData | ConvertTo-Json -Depth 10

try {
    $result = Invoke-RestMethod -Uri "$baseUrl/submissions" -Method Post -Body $testSubmission -ContentType "application/json"
    Write-Host "✅ 提交成功" -ForegroundColor Green
    Write-Host "   记录 ID: $($result.data._id)" -ForegroundColor Gray
    $submissionId = $result.data._id
} catch {
    Write-Host "❌ 提交失败: $_" -ForegroundColor Red
}
Write-Host ""

# 3. 获取所有提交记录
Write-Host "3. 获取所有提交记录..." -ForegroundColor Yellow
try {
    $submissions = Invoke-RestMethod -Uri "$baseUrl/submissions?limit=5" -Method Get
    Write-Host "✅ 获取成功" -ForegroundColor Green
    Write-Host "   总记录数: $($submissions.pagination.total)" -ForegroundColor Gray
    Write-Host "   当前页记录数: $($submissions.data.Count)" -ForegroundColor Gray
} catch {
    Write-Host "❌ 获取失败: $_" -ForegroundColor Red
}
Write-Host ""

# 4. 获取统计数据
Write-Host "4. 获取统计数据..." -ForegroundColor Yellow
try {
    $stats = Invoke-RestMethod -Uri "$baseUrl/statistics" -Method Get
    Write-Host "✅ 统计成功" -ForegroundColor Green
    Write-Host "   总提交数: $($stats.data.totalSubmissions)" -ForegroundColor Gray
    if ($stats.data.byScale) {
        foreach ($scale in $stats.data.byScale) {
            Write-Host "   $($scale._id): 提交 $($scale.count) 次, 平均分 $([math]::Round($scale.avgScore, 2))" -ForegroundColor Gray
        }
    }
} catch {
    Write-Host "❌ 统计失败: $_" -ForegroundColor Red
}
Write-Host ""

# 5. 获取单个记录（如果有 ID）
if ($submissionId) {
    Write-Host "5. 获取单个提交记录..." -ForegroundColor Yellow
    try {
        $single = Invoke-RestMethod -Uri "$baseUrl/submissions/$submissionId" -Method Get
        Write-Host "✅ 获取成功" -ForegroundColor Green
        Write-Host "   量表: $($single.data.scaleName)" -ForegroundColor Gray
        Write-Host "   得分: $($single.data.score)" -ForegroundColor Gray
    } catch {
        Write-Host "❌ 获取失败: $_" -ForegroundColor Red
    }
    Write-Host ""
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "测试完成！" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "提示:" -ForegroundColor Yellow
Write-Host "- 访问 http://localhost:3000 查看前端界面" -ForegroundColor Gray
Write-Host "- 使用 MongoDB Compass 查看数据库内容" -ForegroundColor Gray
Write-Host "- 查看 README.md 了解更多 API 用法" -ForegroundColor Gray
