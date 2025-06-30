/**
 * Auth Service 客户端SDK
 * 用于处理与Auth Service的认证交互
 */
class AuthClient {
    constructor(options = {}) {
        this.authServiceURL = options.authServiceURL || 'http://localhost:3001';
        this.clientURL = options.clientURL || 'http://localhost:8080';
        this.tenantId = options.tenantId || 'default'; // 使用默认租户
        
        // Token存储
        this.accessToken = null;
        this.refreshToken = null;
        this.user = null;
        
        // 自动加载存储的token
        this.loadStoredTokens();
    }

    /**
     * 从localStorage加载存储的token
     */
    loadStoredTokens() {
        try {
            this.accessToken = localStorage.getItem('auth_access_token');
            this.refreshToken = localStorage.getItem('auth_refresh_token');
            const userData = localStorage.getItem('auth_user_data');
            if (userData) {
                this.user = JSON.parse(userData);
            }
        } catch (error) {
            console.error('加载存储的token失败:', error);
        }
    }

    /**
     * 保存token到localStorage
     */
    saveTokens(accessToken, refreshToken = null, userData = null) {
        this.accessToken = accessToken;
        if (refreshToken) {
            this.refreshToken = refreshToken;
        }
        if (userData) {
            this.user = userData;
        }

        try {
            localStorage.setItem('auth_access_token', accessToken);
            if (refreshToken) {
                localStorage.setItem('auth_refresh_token', refreshToken);
            }
            if (userData) {
                localStorage.setItem('auth_user_data', JSON.stringify(userData));
            }
        } catch (error) {
            console.error('保存token失败:', error);
        }
    }

    /**
     * 清除所有token
     */
    clearTokens() {
        this.accessToken = null;
        this.refreshToken = null;
        this.user = null;

        try {
            localStorage.removeItem('auth_access_token');
            localStorage.removeItem('auth_refresh_token');
            localStorage.removeItem('auth_user_data');
        } catch (error) {
            console.error('清除token失败:', error);
        }
    }

    /**
     * 检查是否已登录
     */
    isAuthenticated() {
        return !!this.accessToken && !this.isTokenExpired();
    }

    /**
     * 检查token是否过期
     */
    isTokenExpired() {
        if (!this.accessToken) return true;
        
        try {
            const payload = this.parseJWTPayload(this.accessToken);
            const now = Math.floor(Date.now() / 1000);
            return payload.exp < now;
        } catch (error) {
            console.error('解析token失败:', error);
            return true;
        }
    }

    /**
     * 解析JWT payload
     */
    parseJWTPayload(token) {
        try {
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            return JSON.parse(jsonPayload);
        } catch (error) {
            throw new Error('Invalid JWT token');
        }
    }

    /**
     * 获取SSO登录URL
     */
    getLoginURL(redirectURL = null) {
        const redirect = redirectURL || `${this.clientURL}/callback.html`;
        return `${this.authServiceURL}/login?redirect=${encodeURIComponent(redirect)}`;
    }

    /**
     * 跳转到SSO登录页面
     */
    redirectToLogin() {
        const loginURL = this.getLoginURL();
        console.log('跳转到登录页面:', loginURL);
        window.location.href = loginURL;
    }

    /**
     * 处理登录回调（从URL参数获取token）
     */
    async handleLoginCallback() {
        const urlParams = new URLSearchParams(window.location.search);
        const token = urlParams.get('token');
        const error = urlParams.get('error');

        if (error) {
            throw new Error(`登录失败: ${error}`);
        }

        if (!token) {
            throw new Error('未收到访问token');
        }

        // 保存token
        this.saveTokens(token);

        // 获取用户信息
        const userInfo = await this.getUserProfile();
        this.saveTokens(token, null, userInfo);

        return {
            token,
            user: userInfo
        };
    }

    /**
     * 获取用户资料
     */
    async getUserProfile() {
        if (!this.accessToken) {
            throw new Error('未找到访问token');
        }

        try {
            const response = await fetch(`${this.authServiceURL}/auth/profile`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${this.accessToken}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`获取用户信息失败: ${response.status}`);
            }

            const result = await response.json();
            return result.success ? result.data : result;
        } catch (error) {
            console.error('获取用户资料失败:', error);
            throw error;
        }
    }

    /**
     * 刷新访问token
     */
    async refreshAccessToken() {
        if (!this.refreshToken) {
            throw new Error('未找到刷新token');
        }

        try {
            const response = await fetch(`${this.authServiceURL}/auth/refresh`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    refreshToken: this.refreshToken
                })
            });

            if (!response.ok) {
                throw new Error(`刷新token失败: ${response.status}`);
            }

            const result = await response.json();
            if (result.success && result.data) {
                this.saveTokens(result.data.accessToken, result.data.refreshToken);
                return result.data;
            } else {
                throw new Error('刷新token响应格式错误');
            }
        } catch (error) {
            console.error('刷新token失败:', error);
            this.clearTokens();
            throw error;
        }
    }

    /**
     * 登出
     */
    async logout() {
        try {
            // 调用服务端登出API
            if (this.accessToken) {
                await fetch(`${this.authServiceURL}/auth/logout`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.accessToken}`,
                        'Content-Type': 'application/json'
                    }
                });
            }
        } catch (error) {
            console.error('服务端登出失败:', error);
        } finally {
            // 清除本地token
            this.clearTokens();
        }
    }

    /**
     * 获取token信息
     */
    getTokenInfo() {
        if (!this.accessToken) return null;

        try {
            const payload = this.parseJWTPayload(this.accessToken);
            return {
                payload,
                isExpired: this.isTokenExpired(),
                expiresAt: new Date(payload.exp * 1000),
                issuedAt: new Date(payload.iat * 1000),
                userId: payload.sub || payload.userId,
                email: payload.email,
                role: payload.role
            };
        } catch (error) {
            console.error('解析token信息失败:', error);
            return null;
        }
    }

    /**
     * 进行认证API调用
     */
    async apiCall(endpoint, options = {}) {
        if (!this.accessToken) {
            throw new Error('未找到访问token');
        }

        const url = `${this.authServiceURL}${endpoint}`;
        const headers = {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json',
            ...options.headers
        };

        try {
            const response = await fetch(url, {
                ...options,
                headers
            });

            if (response.status === 401 && this.refreshToken) {
                // 尝试刷新token
                await this.refreshAccessToken();
                
                // 重试请求
                const retryResponse = await fetch(url, {
                    ...options,
                    headers: {
                        ...headers,
                        'Authorization': `Bearer ${this.accessToken}`
                    }
                });
                
                return retryResponse;
            }

            return response;
        } catch (error) {
            console.error('API调用失败:', error);
            throw error;
        }
    }
}

// 创建全局实例
window.authClient = new AuthClient({
    authServiceURL: 'http://localhost:3001',
    clientURL: 'http://localhost:8080'
});

// 导出类和实例
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AuthClient, authClient: window.authClient };
}