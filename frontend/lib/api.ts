import Cookies from 'js-cookie';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  errors?: any[];
}

class ApiService {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    // Add auth token if available
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${token}`,
      } as HeadersInit;
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        // Handle authentication errors (401 Unauthorized)
        if (response.status === 401) {
          console.log('Authentication failed - token may be expired or invalid');
          this.handleAuthError();
        }
        throw new Error(data.message || 'API request failed');
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  private handleAuthError() {
    // Remove auth token
    this.removeAuthToken();
    
    // Show toast notification
    if (typeof window !== 'undefined') {
      // Import toast dynamically to avoid SSR issues
      import('@/hooks/use-toast').then(({ useToast }) => {
        // Note: This won't work directly in the API service
        // We'll handle this in the components that use the API
        console.log('User logged out due to expired/invalid token');
      }).catch(() => {
        console.log('User logged out due to expired/invalid token');
      });
    }
    
    // Redirect to login page if we're not already there
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }

  // Authentication endpoints
  async register(userData: {
    name: string;
    email: string;
    phoneNumber: string;
    countryCode: string;
    password: string;
    invitationData?: any;
  }): Promise<ApiResponse<{ user: any; token: string }>> {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(credentials: {
    email: string;
    password: string;
  }): Promise<ApiResponse<{ user: any; token: string }>> {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  async getCurrentUser(): Promise<ApiResponse<{ user: any }>> {
    return this.request('/auth/me');
  }

  async logout(): Promise<ApiResponse> {
    return this.request('/auth/logout', {
      method: 'POST',
    });
  }

  // Forgot password endpoints
  async forgotPassword(email: string): Promise<ApiResponse> {
    return this.request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(token: string, password: string): Promise<ApiResponse> {
    return this.request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    });
  }

  // AI endpoints
  async aiChat(messages: any[], options?: any, init?: RequestInit): Promise<ApiResponse<{ content: string }>> {
    return this.request('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ messages, options }),
      ...(init || {}),
    });
  }

  async aiTitleSynopsis(text: string): Promise<ApiResponse<{ title: string; synopsis: string }>> {
    return this.request('/ai/title-synopsis', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  }

  async aiTTS(text: string, voiceId?: string, modelId?: string): Promise<ArrayBuffer> {
    const url = `${this.baseURL}/ai/tts`;
    const token = localStorage.getItem('authToken');
    
    console.log('TTS request:', { url, hasToken: !!token, textLength: text.length });
    
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ text, voiceId, modelId }),
      });
      
      console.log('TTS response status:', resp.status, resp.statusText);
      
      if (!resp.ok) {
        // Handle authentication errors (401 Unauthorized)
        if (resp.status === 401) {
          console.log('Authentication failed during TTS - token may be expired or invalid');
          this.handleAuthError();
          throw new Error('Authentication failed');
        }
        
        // Try to get error details from response
        let errorMessage = 'TTS failed';
        try {
          const errorData = await resp.text();
          console.log('TTS error response:', errorData);
          errorMessage = `TTS failed: ${resp.status} ${resp.statusText}`;
        } catch (e) {
          errorMessage = `TTS failed: ${resp.status} ${resp.statusText}`;
        }
        
        throw new Error(errorMessage);
      }
      
      return await resp.arrayBuffer();
    } catch (error: any) {
      console.error('TTS request failed:', error);
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error('Network error: Cannot connect to TTS service');
      }
      throw error;
    }
  }

  async finalizeStory(transcript: string, extra?: { date?: string; category?: string; privacy?: string; mood?: string }): Promise<ApiResponse<{ story: any }>> {
    return this.request('/ai/finalize-story', {
      method: 'POST',
      body: JSON.stringify({ transcript, ...(extra || {}) }),
    });
  }

  async getStories(): Promise<ApiResponse<{ stories: any[] }>> {
    return this.request('/stories');
  }

  async getStory(id: string): Promise<ApiResponse<{ story: any }>> {
    return this.request(`/stories/${id}`);
  }

  async updateStory(id: string, updates: Partial<{ title: string; content: string; narrative: string; summary: string; category: string; privacy: string; mood: string; date: string; media: { images?: { url: string; caption?: string; alt?: string }[] } }>): Promise<ApiResponse<{ story: any }>> {
    return this.request(`/stories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async getCloudinarySignature(): Promise<ApiResponse<{ cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string }>> {
    return this.request('/stories/upload-signature');
  }

  async deleteStory(id: string): Promise<ApiResponse> {
    return this.request(`/stories/${id}`, {
      method: 'DELETE',
    });
  }

  // SMS Verification endpoints
  async sendSMSVerification(data: {
    phoneNumber: string;
    countryCode: string;
  }): Promise<ApiResponse<{ phoneNumber: string; expiresIn: string }>> {
    return this.request('/verification/send-sms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Alias for sendSMSVerification (for login workflow)
  async sendVerificationSMS(data: {
    phoneNumber: string;
    countryCode: string;
  }): Promise<ApiResponse<{ phoneNumber: string; expiresIn: string }>> {
    return this.sendSMSVerification(data);
  }

  async verifySMSCode(data: {
    phoneNumber: string;
    countryCode: string;
    code: string;
  }): Promise<ApiResponse<{ verified: boolean; token: string }>> {
    return this.request('/verification/verify-sms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Alias for verifySMSCode (for login workflow)
  async verifySMS(data: {
    phoneNumber: string;
    countryCode: string;
    code: string;
  }): Promise<ApiResponse<{ verified: boolean; token: string }>> {
    return this.verifySMSCode(data);
  }

  async resendSMSVerification(data: {
    phoneNumber: string;
    countryCode: string;
  }): Promise<ApiResponse<{ phoneNumber: string; expiresIn: string }>> {
    return this.request('/verification/resend-sms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Invitation endpoints
  async sendInvitation(data: {
    firstName: string;
    email: string;
    relationship?: string;
    childName?: string;
    message?: string;
  }): Promise<ApiResponse<{
    email: string;
    invitationToken: string;
    expiresAt: string;
  }>> {
    return this.request('/invitations/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async verifyInvitation(token: string): Promise<ApiResponse<{
    firstName: string;
    email: string;
    relationship?: string;
    childName?: string;
    message?: string;
    invitedAt: string;
    expiresAt: string;
  }>> {
    return this.request('/invitations/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  async resendInvitation(token: string): Promise<ApiResponse<{
    email: string;
    invitationToken: string;
    expiresAt: string;
  }>> {
    return this.request('/invitations/resend', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  // Utility methods
  setAuthToken(token: string) {
    localStorage.setItem('authToken', token);
    Cookies.set('authToken', token);
  }

  getAuthToken(): string | null {
    return localStorage.getItem('authToken') || Cookies.get('authToken') || null;
  }

  removeAuthToken() {
    localStorage.removeItem('authToken');
    Cookies.remove('authToken');
  }

  isAuthenticated(): boolean {
    return !!this.getAuthToken();
  }
}

// Create and export a singleton instance
export const api = new ApiService(API_BASE_URL);

// Export types
export type { ApiResponse }; 