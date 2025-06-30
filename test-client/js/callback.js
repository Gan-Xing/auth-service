/**
 * OAuth回调处理逻辑
 * 处理从Auth Service返回的登录回调
 */
class CallbackHandler {
    constructor() {
        this.authClient = window.authClient;
        this.init();
    }

    /**
     * 初始化回调处理
     */
    async init() {
        console.log('🔄 初始化OAuth回调处理器...');
        
        try {
            // 步骤1: 验证Token
            addLog('解析URL参数中的token...', 'info');
            activateStep(1);
            
            await this.delay(500);
            
            // 处理登录回调
            const result = await this.authClient.handleLoginCallback();
            addLog(`✅ Token验证成功: ${result.token.substring(0, 20)}...`, 'success');
            
            // 步骤2: 获取用户信息
            activateStep(2);
            addLog('获取用户信息...', 'info');
            
            await this.delay(500);
            
            addLog(`✅ 用户信息获取成功: ${result.user.email}`, 'success');
            
            // 步骤3: 跳转到应用
            activateStep(3);
            addLog('准备跳转到主应用...', 'info');
            
            await this.delay(1000);
            
            addLog('✅ 登录流程完成，正在跳转...', 'success');
            
            // 跳转回主应用
            await this.delay(1500);
            this.redirectToApp();
            
        } catch (error) {
            console.error('❌ 回调处理失败:', error);
            this.handleError(error);
        }
    }

    /**
     * 处理错误
     */
    handleError(error) {
        addLog(`❌ 错误: ${error.message}`, 'error');
        
        const errorMessage = this.getErrorMessage(error);
        showError(errorMessage, error.stack || error.toString());
        
        console.error('回调处理错误详情:', error);
    }

    /**
     * 获取友好的错误信息
     */
    getErrorMessage(error) {
        const errorMessages = {
            '未收到访问token': '登录过程中未收到有效的访问令牌，请重试登录。',
            '登录失败': '身份验证失败，请检查您的登录凭据。',
            '获取用户信息失败': '无法获取用户资料，令牌可能已过期。',
            'Invalid JWT token': '收到的令牌格式无效，请重新登录。',
            'Network Error': '网络连接错误，请检查网络状态后重试。'
        };

        // 查找匹配的错误信息
        for (const [key, message] of Object.entries(errorMessages)) {
            if (error.message.includes(key)) {
                return message;
            }
        }

        // 默认错误信息
        return `登录过程中出现未知错误: ${error.message}`;
    }

    /**
     * 跳转到主应用
     */
    redirectToApp() {
        const appURL = 'index.html';
        console.log('🏠 跳转到主应用:', appURL);
        
        // 使用replace避免在历史记录中留下回调页面
        window.location.replace(appURL);
    }

    /**
     * 延迟函数
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 分析URL参数并记录
     */
    analyzeURLParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const params = {};
        
        for (const [key, value] of urlParams.entries()) {
            params[key] = value;
        }

        console.log('📋 URL参数分析:', params);
        
        if (Object.keys(params).length === 0) {
            addLog('⚠️ 未发现URL参数', 'warning');
        } else {
            Object.entries(params).forEach(([key, value]) => {
                if (key === 'token') {
                    addLog(`📝 发现参数 ${key}: ${value.substring(0, 20)}...`, 'info');
                } else {
                    addLog(`📝 发现参数 ${key}: ${value}`, 'info');
                }
            });
        }

        return params;
    }

    /**
     * 验证Token格式
     */
    validateTokenFormat(token) {
        if (!token) {
            throw new Error('Token为空');
        }

        if (typeof token !== 'string') {
            throw new Error('Token格式无效：不是字符串');
        }

        // JWT应该有三个部分，用.分隔
        const parts = token.split('.');
        if (parts.length !== 3) {
            throw new Error('Token格式无效：不是有效的JWT格式');
        }

        addLog('✅ Token格式验证通过', 'success');
        return true;
    }

    /**
     * 解析并显示Token信息
     */
    parseAndDisplayToken(token) {
        try {
            const tokenInfo = this.authClient.parseJWTPayload(token);
            const expiresAt = new Date(tokenInfo.exp * 1000);
            const issuedAt = new Date(tokenInfo.iat * 1000);

            addLog(`👤 用户ID: ${tokenInfo.sub || 'N/A'}`, 'info');
            addLog(`📧 邮箱: ${tokenInfo.email || 'N/A'}`, 'info');
            addLog(`⏰ 签发时间: ${issuedAt.toLocaleString()}`, 'info');
            addLog(`⏳ 过期时间: ${expiresAt.toLocaleString()}`, 'info');

            return tokenInfo;
        } catch (error) {
            addLog(`⚠️ Token解析失败: ${error.message}`, 'warning');
            return null;
        }
    }
}

// 页面加载完成后初始化回调处理器
document.addEventListener('DOMContentLoaded', () => {
    console.log('📄 回调页面加载完成');
    
    // 分析URL参数
    const urlParams = new URLSearchParams(window.location.search);
    console.log('🔍 URL参数:', Object.fromEntries(urlParams.entries()));
    
    // 延迟一下再开始处理，让用户看到加载界面
    setTimeout(() => {
        window.callbackHandler = new CallbackHandler();
    }, 1000);
});

// 全局函数供HTML调用
window.CallbackHandler = CallbackHandler;