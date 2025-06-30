// 通用Token管理脚本
// 可以被所有管理后台页面引用

class TokenManager {
    constructor() {
        this.tokenKey = 'admin_access_token';
        this.refreshTokenKey = 'admin_refresh_token';
        this.expiresAtKey = 'admin_token_expires_at';
        this.userKey = 'admin_user_info';
        this.refreshCheckInterval = null;
        this.apiRequestQueue = [];
    }

    // 获取访问token
    getAccessToken() {
        return localStorage.getItem(this.tokenKey);
    }

    // 获取用户信息
    getUserInfo() {
        const userStr = localStorage.getItem(this.userKey);
        return userStr ? JSON.parse(userStr) : null;
    }

    // 保存token信息
    saveTokens(tokenData) {
        const now = Date.now();
        const expiresAt = now + (24 * 60 * 60 * 1000); // 24小时后过期
        
        localStorage.setItem(this.tokenKey, tokenData.token);
        localStorage.setItem(this.expiresAtKey, expiresAt.toString());
        
        if (tokenData.user) {
            localStorage.setItem(this.userKey, JSON.stringify(tokenData.user));
        }
        
        console.log('Token saved, expires at:', new Date(expiresAt));
    }

    // 检查token是否过期
    isTokenExpired() {
        const expiresAt = localStorage.getItem(this.expiresAtKey);
        if (!expiresAt) return true;
        
        const now = Date.now();
        return now >= parseInt(expiresAt);
    }

    // 检查token是否即将过期（5分钟内）
    isTokenExpiringSoon() {
        const expiresAt = localStorage.getItem(this.expiresAtKey);
        if (!expiresAt) return true;
        
        const now = Date.now();
        const fiveMinutes = 5 * 60 * 1000;
        return now >= (parseInt(expiresAt) - fiveMinutes);
    }

    // 清除所有token信息
    clearTokens() {
        localStorage.removeItem(this.tokenKey);
        localStorage.removeItem(this.refreshTokenKey);
        localStorage.removeItem(this.expiresAtKey);
        localStorage.removeItem(this.userKey);
        console.log('Tokens cleared');
    }

    // 检查是否已登录
    isLoggedIn() {
        return this.getAccessToken() && !this.isTokenExpired();
    }

    // 刷新token
    async refreshToken() {
        try {
            console.log('正在刷新token...');
            
            const response = await fetch('/auth/refresh', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    refreshToken: this.getAccessToken() // 管理员使用access token作为refresh token
                })
            });

            if (!response.ok) {
                throw new Error('Token refresh failed');
            }

            const result = await response.json();
            
            if (result.success && result.data) {
                // 更新token
                const now = Date.now();
                const expiresAt = now + (24 * 60 * 60 * 1000); // 24小时后过期
                
                localStorage.setItem(this.tokenKey, result.data.token);
                localStorage.setItem(this.expiresAtKey, expiresAt.toString());
                
                console.log('Token刷新成功，新的过期时间:', new Date(expiresAt));
                return true;
            } else {
                throw new Error('Invalid refresh response');
            }
        } catch (error) {
            console.error('Token刷新失败:', error);
            this.handleTokenRefreshFailure();
            return false;
        }
    }

    // 处理token刷新失败
    handleTokenRefreshFailure() {
        console.log('Token刷新失败，需要重新登录');
        this.clearTokens();
        
        // 显示友好的提示消息
        if (confirm('您的登录状态已过期，需要重新登录。点击确定跳转到登录页面。')) {
            window.location.href = '/admin/login';
        } else {
            window.location.href = '/admin/login';
        }
    }

    // 启动自动刷新检查
    startAutoRefresh() {
        // 清除现有的定时器
        if (this.refreshCheckInterval) {
            clearInterval(this.refreshCheckInterval);
        }

        // 每10分钟检查一次
        this.refreshCheckInterval = setInterval(async () => {
            if (!this.isLoggedIn()) {
                this.handleTokenRefreshFailure();
                return;
            }

            if (this.isTokenExpiringSoon()) {
                await this.refreshToken();
            }
        }, 10 * 60 * 1000); // 10分钟

        console.log('Token自动刷新检查已启动');
    }

    // 停止自动刷新检查
    stopAutoRefresh() {
        if (this.refreshCheckInterval) {
            clearInterval(this.refreshCheckInterval);
            this.refreshCheckInterval = null;
            console.log('Token自动刷新检查已停止');
        }
    }

    // 包装fetch请求，自动处理token
    async secureApiCall(url, options = {}) {
        // 检查登录状态
        if (!this.isLoggedIn()) {
            this.handleTokenRefreshFailure();
            return null;
        }

        // 自动添加Authorization header
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        const token = this.getAccessToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const requestOptions = {
            ...options,
            headers
        };

        try {
            const response = await fetch(url, requestOptions);
            
            // 如果收到401，尝试刷新token
            if (response.status === 401) {
                console.log('收到401响应，尝试刷新token');
                const refreshSuccess = await this.refreshToken();
                
                if (refreshSuccess) {
                    // 重新尝试请求
                    const newToken = this.getAccessToken();
                    headers['Authorization'] = `Bearer ${newToken}`;
                    return await fetch(url, { ...requestOptions, headers });
                } else {
                    return response; // 刷新失败，返回原始响应
                }
            }
            
            return response;
        } catch (error) {
            console.error('API请求失败:', error);
            throw error;
        }
    }

    // 登出
    logout() {
        this.stopAutoRefresh();
        this.clearTokens();
        window.location.href = '/admin/login';
    }

    // 初始化页面检查
    initPageCheck() {
        // 检查登录状态
        if (!this.isLoggedIn()) {
            console.log('未登录或token已过期，跳转到登录页');
            window.location.href = '/admin/login';
            return false;
        }

        // 显示用户信息
        const userInfo = this.getUserInfo();
        if (userInfo) {
            console.log('当前登录用户:', userInfo.email);
            const userEmailElement = document.getElementById('userEmail');
            if (userEmailElement) {
                userEmailElement.textContent = userInfo.email;
            }
        } else {
            const userEmailElement = document.getElementById('userEmail');
            if (userEmailElement) {
                userEmailElement.textContent = '管理员';
            }
        }

        // 启动自动刷新
        this.startAutoRefresh();
        
        // 如果token即将过期，立即刷新
        if (this.isTokenExpiringSoon()) {
            this.refreshToken();
        }

        return true;
    }

    // 页面卸载清理
    cleanup() {
        this.stopAutoRefresh();
    }
}

// 创建全局token管理器实例
if (typeof window !== 'undefined') {
    window.tokenManager = new TokenManager();
    
    // 页面加载时自动初始化
    document.addEventListener('DOMContentLoaded', function() {
        window.tokenManager.initPageCheck();
    });

    // 页面卸载时清理
    window.addEventListener('beforeunload', function() {
        window.tokenManager.cleanup();
    });

    // 监听storage事件，处理多标签页同步
    window.addEventListener('storage', function(e) {
        if (e.key === window.tokenManager.tokenKey || e.key === window.tokenManager.expiresAtKey) {
            if (!window.tokenManager.isLoggedIn()) {
                console.log('其他标签页登出，当前页面也需要登出');
                window.location.href = '/admin/login';
            }
        }
    });
}