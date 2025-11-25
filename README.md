# 心理测评问卷系统

一个基于 Node.js + Express + MongoDB 的心理测评问卷系统。

## 功能特点

- ✅ 支持三种量表：CES-D（抑郁）、GAD-7（焦虑）、PHQ-9（抑郁）
- ✅ 数据持久化存储到 MongoDB
- ✅ RESTful API 接口
- ✅ 雷达图可视化
- ✅ Excel 导出功能
- ✅ 统计分析功能

## 安装步骤

### 1. 安装依赖

```bash
npm install
```

### 2. 安装 MongoDB

#### Windows:
- 下载 MongoDB Community Server: https://www.mongodb.com/try/download/community
- 安装后启动 MongoDB 服务

#### 或使用 MongoDB Atlas（云数据库）:
- 注册账号: https://www.mongodb.com/cloud/atlas
- 创建免费集群
- 获取连接字符串并更新 `.env` 文件

### 3. 配置环境变量

编辑 `.env` 文件，设置 MongoDB 连接字符串：

```
MONGODB_URI=mongodb://localhost:27017/questionnaire_db
PORT=3000
```

### 4. 启动服务器

```bash
# 开发模式（自动重启）
npm run dev

# 生产模式
npm start
```

服务器将在 http://localhost:3000 运行

## API 接口

### 1. 提交问卷
```
POST /api/submissions
Content-Type: application/json

{
  "scaleId": "CESD",
  "scaleName": "CES-D（20题）",
  "answers": [0, 1, 2, 3, ...],
  "score": 25,
  "interpretation": {
    "level": "可能存在抑郁倾向",
    "text": "总分较高..."
  },
  "userId": "user123" // 可选
}
```

### 2. 获取所有提交记录
```
GET /api/submissions?page=1&limit=10&scaleId=CESD&userId=user123
```

### 3. 获取单个提交记录
```
GET /api/submissions/:id
```

### 4. 获取统计数据
```
GET /api/statistics?userId=user123
```

### 5. 删除提交记录
```
DELETE /api/submissions/:id
```

### 6. 健康检查
```
GET /api/health
```

## 数据库结构

### Submission 集合

```javascript
{
  scaleId: String,        // 量表ID: CESD, GAD7, PHQ9
  scaleName: String,      // 量表名称
  timestamp: Date,        // 提交时间
  answers: [Number],      // 答案数组
  score: Number,          // 总分
  interpretation: {       // 解释
    level: String,
    text: String
  },
  userId: String,         // 用户ID（可选）
  metadata: {             // 元数据
    userAgent: String,
    ipAddress: String
  },
  createdAt: Date,        // 创建时间（自动）
  updatedAt: Date         // 更新时间（自动）
}
```

## 技术栈

- **前端**: HTML5, TailwindCSS, Chart.js, SheetJS
- **后端**: Node.js, Express
- **数据库**: MongoDB, Mongoose
- **其他**: CORS, dotenv

## 开发说明

- 前端代码在 `index.html` 中
- 后端代码在 `server.js` 中
- 数据库模型使用 Mongoose ODM
- 支持跨域请求（CORS）

## 注意事项

1. 确保 MongoDB 服务正在运行
2. 首次使用需要安装依赖：`npm install`
3. 生产环境建议使用环境变量管理敏感信息
4. 建议为 MongoDB 设置用户名和密码

## 许可证

ISC
