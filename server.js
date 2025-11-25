const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static('.')); // 提供静态文件服务

// MongoDB 连接
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/questionnaire_db';

mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ MongoDB 连接成功'))
  .catch(err => console.error('❌ MongoDB 连接失败:', err));

// 定义问卷提交的 Schema
const submissionSchema = new mongoose.Schema({
  scaleId: {
    type: String,
    required: true,
    enum: ['CESD', 'GAD7', 'PHQ9']
  },
  scaleName: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  answers: [{
    type: Number,
    required: true
  }],
  score: {
    type: Number,
    required: true
  },
  interpretation: {
    level: String,
    text: String
  },
  // 可选：添加用户标识（如果需要区分不同用户）
  userId: {
    type: String,
    default: 'anonymous'
  },
  // 可选：添加IP地址或其他元数据
  metadata: {
    userAgent: String,
    ipAddress: String
  }
}, {
  timestamps: true // 自动添加 createdAt 和 updatedAt
});

// 创建索引以提高查询性能
submissionSchema.index({ scaleId: 1, timestamp: -1 });
submissionSchema.index({ userId: 1, timestamp: -1 });

const Submission = mongoose.model('Submission', submissionSchema);

// API 路由

// 1. 提交问卷数据
app.post('/api/submissions', async (req, res) => {
  try {
    const { scaleId, scaleName, answers, score, interpretation, userId } = req.body;

    // 数据验证
    if (!scaleId || !scaleName || !answers || score === undefined || !interpretation) {
      return res.status(400).json({ 
        success: false, 
        message: '缺少必要的字段' 
      });
    }

    // 创建新的提交记录
    const submission = new Submission({
      scaleId,
      scaleName,
      answers,
      score,
      interpretation,
      userId: userId || 'anonymous',
      metadata: {
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip
      }
    });

    await submission.save();

    res.status(201).json({
      success: true,
      message: '问卷提交成功',
      data: submission
    });
  } catch (error) {
    console.error('提交问卷失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: error.message
    });
  }
});

// 2. 获取所有提交记录（支持分页和筛选）
app.get('/api/submissions', async (req, res) => {
  try {
    const { 
      scaleId, 
      userId, 
      page = 1, 
      limit = 10,
      sortBy = 'timestamp',
      order = 'desc'
    } = req.query;

    // 构建查询条件
    const query = {};
    if (scaleId) query.scaleId = scaleId;
    if (userId) query.userId = userId;

    // 计算分页
    const skip = (page - 1) * limit;
    const sortOrder = order === 'desc' ? -1 : 1;

    // 查询数据
    const submissions = await Submission
      .find(query)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(parseInt(limit));

    // 获取总数
    const total = await Submission.countDocuments(query);

    res.json({
      success: true,
      data: submissions,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('获取提交记录失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: error.message
    });
  }
});

// 3. 获取单个提交记录
app.get('/api/submissions/:id', async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id);
    
    if (!submission) {
      return res.status(404).json({
        success: false,
        message: '未找到该提交记录'
      });
    }

    res.json({
      success: true,
      data: submission
    });
  } catch (error) {
    console.error('获取提交记录失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: error.message
    });
  }
});

// 4. 获取统计数据
app.get('/api/statistics', async (req, res) => {
  try {
    const { userId } = req.query;
    const query = userId ? { userId } : {};

    // 统计各量表的提交次数
    const stats = await Submission.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$scaleId',
          count: { $sum: 1 },
          avgScore: { $avg: '$score' },
          maxScore: { $max: '$score' },
          minScore: { $min: '$score' }
        }
      }
    ]);

    // 获取总提交数
    const totalSubmissions = await Submission.countDocuments(query);

    res.json({
      success: true,
      data: {
        totalSubmissions,
        byScale: stats
      }
    });
  } catch (error) {
    console.error('获取统计数据失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: error.message
    });
  }
});

// 5. 删除提交记录（可选）
app.delete('/api/submissions/:id', async (req, res) => {
  try {
    const submission = await Submission.findByIdAndDelete(req.params.id);
    
    if (!submission) {
      return res.status(404).json({
        success: false,
        message: '未找到该提交记录'
      });
    }

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除提交记录失败:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误',
      error: error.message
    });
  }
});

// 健康检查端点
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '服务运行正常',
    mongodb: mongoose.connection.readyState === 1 ? '已连接' : '未连接'
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
  console.log(`📊 API 端点: http://localhost:${PORT}/api`);
});
