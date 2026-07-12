# easy-i18n

> 面向前端技术栈（Vue2 / Vue3 / React）的一体化国际化平台，打通「代码扫描提取 → 国际化函数替换 → 翻译协作管理 → 语言包回写发布」全链路。

## 核心能力

| 模块 | 功能 |
|------|------|
| 项目管理 | 项目创建、框架/运行时配置、Git 仓库关联、仪表盘 |
| 代码扫描与提取 | AST 解析（Vue SFC / JS / JSX / TS / TSX）、硬编码中文识别、Key 生成、提取预览 |
| 国际化函数替换 | 框架感知替换（Vue/React）、自动 import、插值参数化、Diff 预览、回滚 |
| 翻译管理（TMS） | 词条 CRUD、机器翻译预填、AI 大模型翻译、翻译记忆、术语库、QA 检查 |
| 语言包回写 | 多格式导出（Flat/Nested/Namespaced JSON）、Git PR 回写、CI/CD CLI |
| 系统集成 | VS Code 插件、Git Hook、MCP Server、开放 API |

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui |
| 后端 | NestJS (TypeScript) + Prisma + PostgreSQL 16 + Redis 7 |
| AST 引擎 | @babel/parser + @babel/traverse + TypeScript Compiler API + @vue/compiler-sfc |
| 工程化 | Turborepo + pnpm Monorepo + Docker Compose |

## Monorepo 结构

```
easy-i18n/
├── apps/
│   ├── web/                 # React 前端（Vite + shadcn/ui）
│   └── server/              # NestJS 后端（Prisma + BullMQ）
├── packages/
│   ├── shared-types/        # 前后端共享类型定义
│   ├── ast-engine/          # AST 解析核心引擎（Babel + Vue + TSC）
│   ├── cli/                 # easy-i18n CLI（P2）
│   ├── vscode-ext/          # VS Code 插件（P2）
│   ├── mcp-server/          # MCP Server（P2）
│   └── eslint-config/       # 统一 ESLint/Prettier 配置
├── docker/                  # Dockerfile + docker-compose.yml
├── turbo.json
└── pnpm-workspace.yaml
```

## 快速开始

### 环境要求

- Node.js >= 20
- pnpm >= 9
- Docker & Docker Compose（用于一键部署）

### 方式一：Docker 一键部署（推荐）

```bash
cd docker
docker-compose up -d
```

启动后访问：
- 前端：http://localhost:5173
- 后端 API：http://localhost:3000
- Swagger 文档：http://localhost:3000/docs

### 方式二：本地开发

```bash
# 安装依赖
pnpm install

# 配置环境变量
cp apps/server/.env.example apps/server/.env

# 初始化数据库
cd apps/server
npx prisma migrate dev
cd ../..

# 启动开发服务（前后端同时启动）
pnpm dev
```

开发模式下：
- 前端：http://localhost:5173（Vite HMR）
- 后端：http://localhost:3000
- Swagger：http://localhost:3000/docs

## AST 引擎使用示例

```typescript
import { scanDirectory, extractFromFile, generateKey, replaceEntries } from '@easy-i18n/ast-engine';
import { KeyStrategy, FrameworkType } from '@easy-i18n/shared-types';

// 1. 扫描目录
const files = scanDirectory('./src', {
  includeDirs: ['src'],
  excludeDirs: ['node_modules', 'dist'],
  excludeFilePatterns: ['*.test.ts'],
  minChineseLength: 1,
  customIgnorePatterns: [],
  extractComments: false,
});

// 2. 提取中文文本
const entries = files.flatMap(file => extractFromFile(file, scanRules));

// 3. 生成 i18n key
const key = generateKey('确定要删除吗？', {
  strategy: KeyStrategy.Namespace,
  namespace: 'common',
});

// 4. 执行函数替换
const replacements = replaceEntries(file, entries, frameworkConfig);
```

## API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/v1/projects | 创建项目 |
| GET | /api/v1/projects | 项目列表 |
| GET | /api/v1/projects/:id | 项目详情 |
| GET | /api/v1/projects/:id/dashboard | 仪表盘 |
| POST | /api/v1/projects/:id/scan | 触发扫描 |
| GET | /api/v1/projects/:id/scan/results | 扫描结果 |
| POST | /api/v1/projects/:id/replace | 执行替换 |
| GET | /api/v1/projects/:id/replacements/diff | Diff 预览 |
| POST | /api/v1/projects/:id/rollback | 回滚替换 |
| GET | /api/v1/projects/:id/entries | 词条列表 |
| POST | /api/v1/projects/:id/entries/mt | 机器翻译 |
| GET | /api/v1/projects/:id/locales/:lang | 导出语言包 |
| POST | /api/v1/projects/:id/writeback | 回写仓库 |

完整 API 文档：http://localhost:3000/docs

## 迭代规划

| 阶段 | 目标 | 功能点数 |
|------|------|----------|
| P0 - MVP | 存量改造闭环 | 19 |
| P1 - 翻译质量与协作 | 翻译提效与团队协作 | 11 |
| P2 - 智能化与集成 | 开发态集成与智能化 | 8 |

## License

MIT
