export type AuthChallenge = {
  id: string;
  expiresAt: number;
  resendAt: number;
  demoCode?: string;
};

export interface AuthProvider {
  sendCode(phone: string): Promise<AuthChallenge>;
  verifyCode(
    phone: string,
    challengeId: string,
    code: string,
  ): Promise<boolean>;
}

type StoredChallenge = AuthChallenge & { phone: string; consumed: boolean };

export class DemoOtpProvider implements AuthProvider {
  private activeByPhone = new Map<string, StoredChallenge>();

  async sendCode(phone: string): Promise<AuthChallenge> {
    const normalized = phone.replace(/\D/g, "");
    if (!/^\d{10,15}$/.test(normalized)) {
      throw new Error("Enter a valid mobile number.");
    }

    const now = Date.now();
    const previous = this.activeByPhone.get(normalized);
    if (previous && now < previous.resendAt) {
      throw new Error("Wait before requesting another demo code.");
    }
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const challenge: StoredChallenge = {
      id: crypto.randomUUID(),
      phone: normalized,
      demoCode: String(100000 + (bytes[0] % 900000)),
      expiresAt: now + 5 * 60_000,
      resendAt: now + 30_000,
      consumed: false,
    };
    this.activeByPhone.set(normalized, challenge);
    return {
      id: challenge.id,
      demoCode: challenge.demoCode,
      expiresAt: challenge.expiresAt,
      resendAt: challenge.resendAt,
    };
  }

  async verifyCode(
    phone: string,
    challengeId: string,
    code: string,
  ): Promise<boolean> {
    const normalized = phone.replace(/\D/g, "");
    const challenge = this.activeByPhone.get(normalized);
    if (
      !challenge ||
      challenge.id !== challengeId ||
      challenge.consumed ||
      Date.now() >= challenge.expiresAt ||
      challenge.demoCode !== code
    ) {
      return false;
    }
    challenge.consumed = true;
    return true;
  }
}

// Replace this provider with the SMS vendor adapter when a real SMS service is configured.
export const authProvider: AuthProvider = new DemoOtpProvider();
