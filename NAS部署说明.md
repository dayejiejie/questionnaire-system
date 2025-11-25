# NAS Docker 部署说明

## 🎯 快速开始

### 选择 MongoDB 镜像

在 NAS Docker 镜像仓库中搜索 "MongoDB"，选择：
- ✅ **mongodb/mongodb-community-server** (推荐)
- 版本：`7.0` 或 `latest`

## 📦 部署方式选择

### 方式 1：Docker Compose（最简单，推荐）

**优点**：
- 一条命令启动所有服务
- 自动管理网络和依赖
- 配置清晰，易于维护

**步骤**：

1. **上传文件到 NAS**
   ```
   /volume1/docker/questionnaire/
   ├── docker-compose.yml
   ├── Dockerfile
   ├── .dockerignore
   ├── package.json
   ├── package-lock.json
   ├── server.js
   ├── index.html
   ├── admin.html
   └── test.html
   ```

2. **SSH 连接 NAS**
   ```bash
   ssh admin@192.168.1.100  # 替换为您的 NAS IP
   ```

3. **进入目录并启动**
   ```bash
   cd /volume1/docker/questionnaire
   docker compose up -d
   ```

4. **检查状态**
   ```bash
   docker compose ps
   docker compose logs -f
   ```

5. **访问系统**
   ```
   http://192.168.1.100:3000
   ```

### 方式 2：群晖 Container Manager（图形界面）

**适用于**：Synology NAS 用户

**步骤**：

1. **打开 Container Manager**（或 Docker 套件）

2. **创建项目**
   - 点击"项目"标签
   - 点击"新增"
   - 项目名称：`questionnaire`
   - 路径：选择上传项目的文件夹
   - 来源：选择"创建 docker-compose.yml"
   - 粘贴 `docker-compose.synology.yml` 的内容

3. **启动项目**
   - 点击"下一步"
   - 检查配置
   - 点击"完成"

4. **查看状态**
   - 在"容器"标签查看运行状态
   - 点击容器名称查看日志

### 方式 3：手动 Docker 命令

**适用于**：想要完全控制的用户

#### 步骤 1：创建网络
```bash
docker network create questionnaire_network
```

#### 步骤 2：启动 MongoDB
```bash
docker run -d \
  --name questionnaire_mongodb \
  --network questionnaire_network \
  --restart always \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=questionnaire_password_2024 \
  -e MONGO_INITDB_DATABASE=questionnaire_db \
  -v /volume1/docker/questionnaire/data/db:/data/db \
  mongodb/mongodb-community-server:7.0
```

#### 步骤 3：构建应用镜像
```bash
cd /volume1/docker/questionnaire
docker build -t questionnaire-app:latest .
```

#### 步骤 4：启动应用
```bash
docker run -d \
  --name questionnaire_app \
  --network questionnaire_network \
  --restart always \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e MONGODB_URI="mongodb://admin:questionnaire_password_2024@questionnaire_mongodb:27017/questionnaire_db?authSource=admin" \
  -e PORT=3000 \
  questionnaire-app:latest
```

## 🔍 验证部署

### 1. 检查容器状态
```bash
# 查看所有容器
docker ps

# 应该看到两个容器在运行：
# - questionnaire_mongodb
# - questionnaire_app
```

### 2. 测试 API
```bash
# 健康检查
curl http://localhost:3000/api/health

# 应该返回：
# {"success":true,"message":"服务运行正常","mongodb":"已连接"}
```

### 3. 访问前端
在浏览器中打开：
- 问卷系统：`http://your-nas-ip:3000`
- 管理后台：`http://your-nas-ip:3000/admin.html`

## 📊 NAS 资源要求

### 最低配置
- CPU：2 核心
- 内存：2GB
- 存储：10GB 可用空间

### 推荐配置
- CPU：4 核心
- 内存：4GB
- 存储：20GB 可用空间

## 🔧 常见 NAS 平台说明

### Synology（群晖）
- 使用 Container Manager 套件
- 数据路径：`/volume1/docker/questionnaire/`
- 支持 Docker Compose

### QNAP（威联通）
- 使用 Container Station
- 数据路径：`/share/Container/questionnaire/`
- 支持 Docker Compose

### 其他 NAS
- 确保已安装 Docker 和 Docker Compose
- 根据实际路径调整配置

## 🛠️ 管理命令

### 查看日志
```bash
# 查看所有日志
docker compose logs

# 实时查看日志
docker compose logs -f

# 查看特定服务日志
docker compose logs app
docker compose logs mongodb
```

### 重启服务
```bash
# 重启所有服务
docker compose restart

# 重启特定服务
docker compose restart app
docker compose restart mongodb
```

### 停止服务
```bash
# 停止所有服务
docker compose down

# 停止但保留数据
docker compose stop
```

### 更新应用
```bash
# 拉取最新代码后
cd /volume1/docker/questionnaire
docker compose down
docker compose build --no-cache
docker compose up -d
```

## 💾 数据备份

### 备份 MongoDB 数据
```bash
# 导出数据
docker exec questionnaire_mongodb mongodump \
  -u admin \
  -p questionnaire_password_2024 \
  --authenticationDatabase admin \
  --out /data/backup

# 复制备份到 NAS
docker cp questionnaire_mongodb:/data/backup ./backup_$(date +%Y%m%d)
```

### 恢复数据
```bash
# 复制备份到容器
docker cp ./backup_20241125 questionnaire_mongodb:/data/restore

# 恢复数据
docker exec questionnaire_mongodb mongorestore \
  -u admin \
  -p questionnaire_password_2024 \
  --authenticationDatabase admin \
  /data/restore
```

### 自动备份脚本
创建 `/volume1/docker/questionnaire/backup.sh`：

```bash
#!/bin/bash
BACKUP_DIR="/volume1/docker/questionnaire/backups"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

docker exec questionnaire_mongodb mongodump \
  -u admin \
  -p questionnaire_password_2024 \
  --authenticationDatabase admin \
  --archive > $BACKUP_DIR/backup_$DATE.archive

# 保留最近 7 天的备份
find $BACKUP_DIR -name "backup_*.archive" -mtime +7 -delete

echo "备份完成: $BACKUP_DIR/backup_$DATE.archive"
```

设置定时任务（在 NAS 控制面板中）：
- 任务：运行 `/volume1/docker/questionnaire/backup.sh`
- 频率：每天凌晨 2:00

## 🔒 安全建议

### 1. 修改默认密码
编辑 `docker-compose.yml`，修改：
```yaml
MONGO_INITDB_ROOT_PASSWORD: your_secure_password_here
```

### 2. 限制端口访问
在 NAS 防火墙中：
- 仅允许内网访问 3000 端口
- 或配置反向代理（Nginx）

### 3. 使用 HTTPS
如果需要外网访问，配置：
- 群晖：使用反向代理服务器 + Let's Encrypt
- QNAP：使用 myQNAPcloud + SSL

## 🌐 外网访问配置

### 使用群晖 DDNS + 反向代理

1. **启用 DDNS**
   - 控制面板 → 外部访问 → DDNS
   - 注册 Synology DDNS

2. **配置反向代理**
   - 控制面板 → 登录门户 → 高级 → 反向代理服务器
   - 来源：`questionnaire.your-ddns.synology.me`
   - 目的地：`localhost:3000`

3. **配置 SSL**
   - 控制面板 → 安全性 → 证书
   - 新增 → Let's Encrypt

## 📱 移动端访问

在局域网内，使用手机访问：
```
http://nas-ip:3000
```

## 🐛 故障排查

### 问题 1：容器无法启动
```bash
# 查看详细错误
docker compose logs

# 检查端口占用
netstat -tulpn | grep 3000
netstat -tulpn | grep 27017
```

### 问题 2：MongoDB 连接失败
```bash
# 测试 MongoDB 连接
docker exec -it questionnaire_mongodb mongosh \
  -u admin \
  -p questionnaire_password_2024 \
  --authenticationDatabase admin
```

### 问题 3：无法访问网页
```bash
# 检查容器状态
docker ps

# 检查应用日志
docker logs questionnaire_app

# 测试端口
curl http://localhost:3000/api/health
```

### 问题 4：NAS 重启后容器未启动
```bash
# 设置自动启动
docker update --restart=always questionnaire_mongodb
docker update --restart=always questionnaire_app

# 或在 docker-compose.yml 中已配置 restart: always
```

## ✅ 部署检查清单

- [ ] NAS 已安装 Docker
- [ ] 项目文件已上传到 NAS
- [ ] 已修改默认密码
- [ ] 容器已启动（`docker ps` 显示两个容器）
- [ ] 健康检查通过（访问 `/api/health`）
- [ ] 可以访问前端页面
- [ ] 可以提交问卷并保存
- [ ] 配置了自动备份（可选）
- [ ] 配置了外网访问（可选）

## 📞 技术支持

如遇问题，请提供：
1. NAS 型号和系统版本
2. Docker 版本（`docker --version`）
3. 容器日志（`docker compose logs`）
4. 错误截图

---

**部署完成后，您的问卷系统将在 NAS 上稳定运行！**
