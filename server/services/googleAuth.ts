import fs from 'node:fs';
import { google } from 'googleapis';
import type { Credentials, OAuth2Client } from 'google-auth-library';
import { ConfigManager } from '../config.js';

export const GOOGLE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/drive.file',
];

export class GoogleAuthService {
  constructor(private readonly configManager: ConfigManager) {}

  public getRedirectUri(baseUrl?: string): string {
    if (baseUrl) {
      return `${baseUrl.replace(/\/$/, '')}/api/auth/google/callback`;
    }
    const { port } = this.configManager.getSettings();
    return `http://localhost:${port}/api/auth/google/callback`;
  }

  public createOAuthClient(baseUrl?: string): OAuth2Client {
    const settings = this.configManager.getSettings();
    if (!settings.googleClientId || !settings.googleClientSecret) {
      throw new Error(
        'Google OAuth Client ID и Client Secret не настроены. Откройте «Настройки» и загрузите файл credentials.json или введите данные вручную.'
      );
    }

    const oauth2Client = new google.auth.OAuth2(
      settings.googleClientId,
      settings.googleClientSecret,
      this.getRedirectUri(baseUrl)
    );

    const savedTokens = this.readTokens();
    if (savedTokens) {
      oauth2Client.setCredentials(savedTokens);
    }

    oauth2Client.on('tokens', (newTokens) => {
      const existing = this.readTokens() || {};
      this.saveTokens({
        ...existing,
        ...newTokens,
      });
    });

    return oauth2Client;
  }

  public readTokens(): Credentials | null {
    if (!fs.existsSync(this.configManager.tokensPath)) {
      return null;
    }
    try {
      const raw = fs.readFileSync(this.configManager.tokensPath, 'utf-8');
      const parsed = JSON.parse(raw) as Credentials;
      if (parsed.access_token || parsed.refresh_token) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  public saveTokens(tokens: Credentials): void {
    this.configManager.ensureDirectories();
    const tmp = `${this.configManager.tokensPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(tokens, null, 2), 'utf-8');
    fs.renameSync(tmp, this.configManager.tokensPath);
  }

  public clearTokens(): void {
    if (fs.existsSync(this.configManager.tokensPath)) {
      fs.unlinkSync(this.configManager.tokensPath);
    }
  }

  public isConnected(): boolean {
    const settings = this.configManager.getSettings();
    if (!settings.googleClientId || !settings.googleClientSecret) {
      return false;
    }
    const tokens = this.readTokens();
    return Boolean(tokens && (tokens.refresh_token || tokens.access_token));
  }

  public generateAuthUrl(baseUrl?: string): string {
    const client = this.createOAuthClient(baseUrl);
    return client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: GOOGLE_OAUTH_SCOPES,
    });
  }

  public async handleCallback(code: string, baseUrl?: string): Promise<void> {
    const client = this.createOAuthClient(baseUrl);
    const { tokens } = await client.getToken(code);
    const existing = this.readTokens() || {};
    this.saveTokens({
      ...existing,
      ...tokens,
    });
  }

  public getAuthorizedClient(baseUrl?: string): OAuth2Client {
    if (!this.isConnected()) {
      throw new Error(
        'Аккаунт Google не подключён. Нажмите кнопку «Подключить Google» в верхней панели приложения.'
      );
    }
    return this.createOAuthClient(baseUrl);
  }
}
