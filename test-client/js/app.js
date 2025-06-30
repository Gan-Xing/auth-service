/**
 * 主应用逻辑
 * 处理UI交互和状态管理
 */
class App {
    constructor() {
        this.authClient = window.authClient;
        this.currentUser = null;
        this.init();
    }

    /**
     * 初始化应用
     */
    async init() {
        console.log('🚀 初始化测试客户端应用...');
        
        // 绑定事件监听器
        this.bindEventListeners();
        
        // 检查登录状态
        await this.checkAuthStatus();
        
        console.log('✅ 应用初始化完成');
    }

    /**
     * 绑定事件监听器
     */
    bindEventListeners() {
        // SSO登录按钮
        const ssoLoginBtn = document.getElementById('ssoLoginBtn');
        if (ssoLoginBtn) {
            ssoLoginBtn.addEventListener('click', () => {
                console.log('🔐 用户点击SSO登录按钮');
                this.handleSSOLogin();
            });
        }

        // 登出按钮
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                console.log('🚪 用户点击登出按钮');
                this.handleLogout();
            });
        }

        // 功能按钮事件
        document.querySelectorAll('.feature-card .btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                this.showFeatureDemo(e.target.closest('.feature-card'));
            });
        });

        // Token信息模态框
        this.setupTokenModal();

        // 监听存储变化（多标签页同步）
        window.addEventListener('storage', (e) => {
            if (e.key === 'auth_access_token' || e.key === 'auth_user_data') {
                console.log('🔄 检测到其他标签页的登录状态变化');
                this.checkAuthStatus();
            }
        });
    }

    /**
     * 检查认证状态
     */
    async checkAuthStatus() {
        console.log('🔍 检查用户认证状态...');
        
        try {
            if (this.authClient.isAuthenticated()) {
                console.log('✅ 用户已登录');
                await this.loadUserData();
                this.showUserSection();
            } else {
                console.log('❌ 用户未登录');
                this.showLoginSection();
            }
        } catch (error) {
            console.error('❌ 检查认证状态失败:', error);
            this.showLoginSection();
        }
    }

    /**
     * 加载用户数据
     */
    async loadUserData() {
        try {
            // 如果已有用户数据，直接使用
            if (this.authClient.user) {
                this.currentUser = this.authClient.user;
                console.log('📱 使用缓存的用户数据:', this.currentUser);
                return;
            }

            // 否则从服务器获取
            console.log('📡 从服务器获取用户信息...');
            this.currentUser = await this.authClient.getUserProfile();
            this.authClient.saveTokens(
                this.authClient.accessToken, 
                this.authClient.refreshToken, 
                this.currentUser
            );
            console.log('✅ 用户信息获取成功:', this.currentUser);
        } catch (error) {
            console.error('❌ 获取用户信息失败:', error);
            throw error;
        }
    }

    /**
     * 处理SSO登录
     */
    handleSSOLogin() {
        console.log('🌐 跳转到Auth Service登录页面...');
        
        // 显示加载状态
        this.showLoadingSection('正在跳转到登录页面...');
        
        // 延迟一下再跳转，让用户看到加载状态
        setTimeout(() => {
            this.authClient.redirectToLogin();
        }, 1000);
    }

    /**
     * 处理登出
     */
    async handleLogout() {
        console.log('🚪 开始登出流程...');
        
        try {
            // 显示加载状态
            this.showLoadingSection('正在登出...');
            
            // 执行登出
            await this.authClient.logout();
            this.currentUser = null;
            
            console.log('✅ 登出成功');
            
            // 延迟一下再切换界面
            setTimeout(() => {
                this.showLoginSection();
                this.showMessage('您已成功登出', 'success');
            }, 1000);
            
        } catch (error) {
            console.error('❌ 登出失败:', error);
            this.showMessage('登出失败: ' + error.message, 'error');
            this.showUserSection(); // 回到用户界面
        }
    }

    /**
     * 显示登录界面
     */
    showLoginSection() {
        this.hideAllSections();
        document.getElementById('loginSection').classList.remove('hidden');
        console.log('👤 显示登录界面');
    }

    /**
     * 显示用户界面
     */
    showUserSection() {
        this.hideAllSections();
        document.getElementById('userSection').classList.remove('hidden');
        this.updateUserUI();
        console.log('🏠 显示用户界面');
    }

    /**
     * 显示加载界面
     */
    showLoadingSection(message = '加载中...') {
        this.hideAllSections();
        const loadingSection = document.getElementById('loadingSection');
        loadingSection.classList.remove('hidden');
        
        const loadingCard = loadingSection.querySelector('.loading-card h3');
        if (loadingCard) {
            loadingCard.textContent = message;
        }
        console.log('⏳ 显示加载界面:', message);
    }

    /**
     * 隐藏所有界面
     */
    hideAllSections() {
        document.querySelectorAll('.section').forEach(section => {
            section.classList.add('hidden');
        });
    }

    /**
     * 更新用户界面
     */
    updateUserUI() {
        if (!this.currentUser) return;

        console.log('🔄 更新用户界面...', this.currentUser);

        // 用户基本信息
        const userName = document.getElementById('userName');
        const userEmail = document.getElementById('userEmail');
        const userInitials = document.getElementById('userInitials');
        const userId = document.getElementById('userId');

        if (userName) {
            const fullName = `${this.currentUser.firstName || ''} ${this.currentUser.lastName || ''}`.trim();
            userName.textContent = fullName || this.currentUser.email;
        }

        if (userEmail) {
            userEmail.textContent = this.currentUser.email;
        }

        if (userInitials) {
            const initials = this.getInitials(this.currentUser.firstName, this.currentUser.lastName, this.currentUser.email);
            userInitials.textContent = initials;
        }

        if (userId) {
            userId.textContent = this.currentUser.id || 'N/A';
        }

        // Token信息
        this.updateTokenInfo();
    }

    /**
     * 更新Token信息
     */
    updateTokenInfo() {
        const tokenInfo = this.authClient.getTokenInfo();
        if (!tokenInfo) return;

        console.log('🔑 更新Token信息...', tokenInfo);

        // 登录时间
        const loginTime = document.getElementById('loginTime');
        if (loginTime) {
            loginTime.textContent = tokenInfo.issuedAt.toLocaleString();
        }

        // Token过期时间
        const tokenExpiry = document.getElementById('tokenExpiry');
        if (tokenExpiry) {
            const expiryText = tokenInfo.isExpired ? 
                '已过期' : 
                tokenInfo.expiresAt.toLocaleString();
            tokenExpiry.textContent = expiryText;
            
            if (tokenInfo.isExpired) {
                tokenExpiry.style.color = '#dc3545';
            }
        }
    }

    /**
     * 获取用户姓名首字母
     */
    getInitials(firstName, lastName, email) {
        if (firstName && lastName) {
            return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase();
        } else if (firstName) {
            return firstName.charAt(0).toUpperCase();
        } else if (email) {
            return email.charAt(0).toUpperCase();
        }
        return 'U';
    }

    /**
     * 功能演示
     */
    showFeatureDemo(featureCard) {
        const title = featureCard.querySelector('h4').textContent;
        this.showMessage(`演示功能: ${title}`, 'info');
        console.log('🎯 演示功能:', title);
    }

    /**
     * 显示消息提示
     */
    showMessage(message, type = 'info') {
        // 创建消息元素
        const messageEl = document.createElement('div');
        messageEl.className = `message message-${type}`;
        messageEl.textContent = message;
        
        // 样式
        Object.assign(messageEl.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '12px 20px',
            borderRadius: '8px',
            color: 'white',
            fontWeight: '600',
            zIndex: '9999',
            maxWidth: '400px',
            opacity: '0',
            transform: 'translateX(100%)',
            transition: 'all 0.3s ease'
        });

        // 颜色
        const colors = {
            success: '#28a745',
            error: '#dc3545',
            info: '#667eea',
            warning: '#ffc107'
        };
        messageEl.style.backgroundColor = colors[type] || colors.info;

        // 添加到页面
        document.body.appendChild(messageEl);

        // 动画显示
        setTimeout(() => {
            messageEl.style.opacity = '1';
            messageEl.style.transform = 'translateX(0)';
        }, 100);

        // 自动隐藏
        setTimeout(() => {
            messageEl.style.opacity = '0';
            messageEl.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (messageEl.parentNode) {
                    messageEl.parentNode.removeChild(messageEl);
                }
            }, 300);
        }, 3000);

        console.log(`💬 显示消息 [${type}]:`, message);
    }

    /**
     * 设置Token模态框
     */
    setupTokenModal() {
        // 添加查看Token的按钮（点击用户邮箱）
        document.addEventListener('click', (e) => {
            if (e.target.id === 'userEmail') {
                this.showTokenModal();
            }
        });

        // 关闭模态框
        const closeBtn = document.getElementById('closeTokenModal');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.hideTokenModal();
            });
        }

        // 点击背景关闭
        document.addEventListener('click', (e) => {
            if (e.target.id === 'tokenModal') {
                this.hideTokenModal();
            }
        });
    }

    /**
     * 显示Token模态框
     */
    showTokenModal() {
        const tokenInfo = this.authClient.getTokenInfo();
        if (!tokenInfo) return;

        const modal = document.getElementById('tokenModal');
        const accessTokenDisplay = document.getElementById('accessTokenDisplay');
        const tokenPayload = document.getElementById('tokenPayload');

        if (accessTokenDisplay) {
            accessTokenDisplay.value = this.authClient.accessToken;
        }

        if (tokenPayload) {
            tokenPayload.textContent = JSON.stringify(tokenInfo.payload, null, 2);
        }

        modal.classList.remove('hidden');
        console.log('🔍 显示Token信息模态框');
    }

    /**
     * 隐藏Token模态框
     */
    hideTokenModal() {
        const modal = document.getElementById('tokenModal');
        modal.classList.add('hidden');
    }
}

// 页面加载完成后初始化应用
document.addEventListener('DOMContentLoaded', () => {
    console.log('📄 页面加载完成，初始化应用...');
    window.app = new App();
});

// 导出App类
if (typeof module !== 'undefined' && module.exports) {
    module.exports = App;
}