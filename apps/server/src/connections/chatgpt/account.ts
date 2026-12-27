import { randomUUID } from "node:crypto";
import { SnowError } from "@snow/shared";
import { z } from "zod";
import type { Secrets } from "../connection.ts";
import { oneAtATime } from "../in-turn.ts";
import { requestTokens, revoke, SignInRefused, type OpenAi } from "./oauth.ts";

const Saved = z.object({
  /** The ID OpenAI gave this copy of Snow Study for this account. */
  clientId: z.string(),
  /** Tells OpenAI who is coming back, so that the student needn't choose an account again. */
  idToken: z.string(),
  email: z.string().optional(),
  /** Missing once OpenAI has ended the sign-in. */
  tokens: z.object({ access: z.string(), refresh: z.string(), expiresAt: z.number() }).optional(),
});
export type SavedAccount = z.infer<typeof Saved>;

const ACCOUNT = "chatgpt", HOST = "chatgpt-host-id";
/** An access token lasts an hour. It is renewed a little early, so it doesn't run out on the way. */
const EARLY_MS = 5 * 60_000;
/** Answers that mean this sign-in is over. After anything else it is kept, because the fault may pass. */
const OVER = ["invalid_grant", "invalid_refresh_token", "token_expired", "refresh_token_expired", "refresh_token_invalidated", "refresh_token_reused"];
/** OpenAI no longer knows this client, so the next sign-in has to register again. */
const CLIENT_GONE = ["invalid_client", "unauthorized_client"];

export const signInAgain = () => new SnowError("You're signed out of ChatGPT. Sign in again on the Your AI page.", "auth");

/** The student's ChatGPT sign-in, kept in `Secrets`. */
export class ChatGptAccount {
  /** A refresh token works once, so two changes to the sign-in must never overlap. */
  private readonly inTurn = oneAtATime();
  constructor(private readonly secrets: Secrets, private readonly openAi: OpenAi) {}

  async saved(): Promise<SavedAccount | undefined> {
    const text = await this.secrets.get(ACCOUNT);
    if (!text) return undefined;
    try { return Saved.parse(JSON.parse(text)); } catch { return undefined; }
  }

  /** Stands for this copy of Snow Study and says nothing about the student. It is made once and outlives every sign-in. */
  async hostId(): Promise<string> {
    const known = await this.secrets.get(HOST);
    if (known) return known;
    const id = `urn:uuid:${randomUUID()}`;
    await this.secrets.set(HOST, id);
    return id;
  }

  /** An access token with some time left on it. */
  async token(): Promise<string> {
    const tokens = (await this.saved())?.tokens;
    if (!tokens) throw signInAgain();
    return tokens.expiresAt - Date.now() > EARLY_MS ? tokens.access : this.renew(tokens.access);
  }

  /** Replaces an access token that has run out or was turned down. */
  renew(old: string): Promise<string> {
    return this.inTurn(async () => {
      const account = await this.saved();
      if (!account?.tokens) throw signInAgain();
      // Another request may have replaced it while this one was waiting.
      if (account.tokens.access !== old) return account.tokens.access;
      try {
        const fresh = await requestTokens(this.openAi, { grant_type: "refresh_token", client_id: account.clientId, refresh_token: account.tokens.refresh });
        const tokens = { access: fresh.access_token, refresh: fresh.refresh_token ?? account.tokens.refresh, expiresAt: Date.now() + fresh.expires_in * 1000 };
        await this.write({ ...account, idToken: fresh.id_token ?? account.idToken, tokens });
        return tokens.access;
      } catch (error) {
        if (!(error instanceof SignInRefused)) throw error;
        if (CLIENT_GONE.includes(error.code)) await this.write(undefined);
        else if (OVER.includes(error.code)) await this.write({ ...account, tokens: undefined });
        else throw new SnowError("ChatGPT couldn't renew your sign-in just now. Try again in a few minutes.", "unavailable");
        throw signInAgain();
      }
    });
  }

  save(account: SavedAccount): Promise<void> { return this.inTurn(() => this.write(account)); }

  /**
   * Forgets the account, then ends the sign-in at OpenAI. False means that OpenAI couldn't be told.
   * The client ID goes too: it belongs to one account, and keeping it would stop the student choosing another.
   */
  forget(): Promise<boolean> {
    return this.inTurn(async () => {
      const account = await this.saved();
      await this.write(undefined);
      return account?.tokens ? revoke(this.openAi, account.clientId, account.tokens.refresh) : true;
    });
  }

  private write(account: SavedAccount | undefined): Promise<void> { return this.secrets.set(ACCOUNT, account && JSON.stringify(account)); }
}
