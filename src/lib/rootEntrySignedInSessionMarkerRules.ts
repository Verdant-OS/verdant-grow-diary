import {
  resolveRootEntrySurface,
  ROOT_ENTRY_PRE_HYDRATION_SURFACE,
  type RootEntrySurface,
} from "@/lib/rootEntryRules";

/**
 * Client-only homepage session hint. The server HTML always keeps the public
 * hero. A tab that already holds a signed-in marker must not paint that hero
 * while the session check is still running.
 */
export class RootEntrySignedInSessionMarkerRules {
  static readonly IDENTITY_STORAGE_KEY = "verdant:auth:last-resolved-identity:v1";
  static readonly DOCUMENT_FLAG_ATTRIBUTE = "data-verdant-home-session";
  static readonly DOCUMENT_FLAG_VALUE = "pending";
  static readonly LANDING_SURFACE_ATTRIBUTE = "data-root-entry-surface";
  static readonly LANDING_SURFACE_VALUE = "landing";
  static readonly PENDING_ELEMENT_ID = "verdant-signed-in-home-pending";
  static readonly PENDING_LABEL = "Loading…";

  static hasPersistedSignedInSession(
    storage: Pick<Storage, "getItem" | "key" | "length"> | null | undefined,
  ): boolean {
    if (!storage) return false;
    try {
      const identity = storage.getItem(this.IDENTITY_STORAGE_KEY);
      if (typeof identity === "string" && identity.length > 0) return true;
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (!key || !/^sb-[a-z0-9-]+-auth-token$/i.test(key)) continue;
        const raw = storage.getItem(key);
        if (typeof raw === "string" && raw.includes("access_token")) return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  static resolveHydratedSurface(input: {
    hydrated: boolean;
    authLoading: boolean;
    hasAuthenticatedUser: boolean;
    hasPersistedSignedInSession: boolean;
  }): RootEntrySurface {
    if (!input.hydrated) return ROOT_ENTRY_PRE_HYDRATION_SURFACE;
    if (input.hasPersistedSignedInSession && input.authLoading && !input.hasAuthenticatedUser) {
      return "loading";
    }
    return resolveRootEntrySurface({
      authLoading: input.authLoading,
      hasAuthenticatedUser: input.hasAuthenticatedUser,
    });
  }

  static earlyGuardScript(): string {
    const identityKey = JSON.stringify(this.IDENTITY_STORAGE_KEY);
    const flag = JSON.stringify(this.DOCUMENT_FLAG_ATTRIBUTE);
    const value = JSON.stringify(this.DOCUMENT_FLAG_VALUE);
    return (
      "(function(){try{" +
      'if(location.pathname!=="/")return;' +
      "var s=window.sessionStorage;if(!s)return;" +
      "var signed=false;" +
      "var id=s.getItem(" +
      identityKey +
      ");" +
      'if(typeof id==="string"&&id.length>0)signed=true;' +
      "if(!signed){for(var i=0;i<s.length;i++){var k=s.key(i);" +
      "if(!k||!/^sb-[a-z0-9-]+-auth-token$/i.test(k))continue;" +
      "var raw=s.getItem(k);" +
      'if(typeof raw==="string"&&raw.indexOf("access_token")!==-1){signed=true;break;}}}' +
      "if(signed)document.documentElement.setAttribute(" +
      flag +
      "," +
      value +
      ");" +
      "}catch(e){}})();"
    );
  }

  static bodyPendingScript(): string {
    const flag = JSON.stringify(this.DOCUMENT_FLAG_ATTRIBUTE);
    const value = JSON.stringify(this.DOCUMENT_FLAG_VALUE);
    const id = JSON.stringify(this.PENDING_ELEMENT_ID);
    const label = JSON.stringify(this.PENDING_LABEL);
    const landing = JSON.stringify(
      `[${this.LANDING_SURFACE_ATTRIBUTE}="${this.LANDING_SURFACE_VALUE}"]`,
    );
    return (
      "(function(){try{" +
      "var root=document.documentElement;" +
      "if(root.getAttribute(" +
      flag +
      ")!==" +
      value +
      ")return;" +
      "var id=" +
      id +
      ";" +
      "var seen=false;" +
      "function node(){return document.getElementById(id);}" +
      "function show(){var n=node();if(!n)return;if(n.textContent!==" +
      label +
      ")n.textContent=" +
      label +
      ";if(n.getAttribute('role')!=='status')n.setAttribute('role','status');" +
      "if(n.getAttribute('aria-live')!=='polite')n.setAttribute('aria-live','polite');}" +
      "function clear(){var n=node();if(n){if(n.textContent!=='')n.textContent='';" +
      "if(n.hasAttribute('role'))n.removeAttribute('role');" +
      "if(n.hasAttribute('aria-live'))n.removeAttribute('aria-live');}" +
      "if(root.hasAttribute(" +
      flag +
      "))root.removeAttribute(" +
      flag +
      ");}" +
      "function sync(){if(document.querySelector(" +
      landing +
      ")){seen=true;show();return;}if(seen)clear();}" +
      "show();" +
      "sync();" +
      "new MutationObserver(sync).observe(root,{childList:true,subtree:true});" +
      "}catch(e){}})();"
    );
  }

  static earlyGuardCss(): string {
    const pending = `#${this.PENDING_ELEMENT_ID}`;
    const flag = `html[${this.DOCUMENT_FLAG_ATTRIBUTE}="${this.DOCUMENT_FLAG_VALUE}"]`;
    const landing = `[${this.LANDING_SURFACE_ATTRIBUTE}="${this.LANDING_SURFACE_VALUE}"]`;
    return (
      `${pending}{display:none;min-height:60vh;align-items:center;justify-content:center;color:inherit}` +
      `${flag}:has(${landing}) ${pending}{display:flex}` +
      `${flag} ${landing}{display:none}`
    );
  }
}
