import type { OfflineAminoSigner } from '@cosmjs/amino';

/**
 * Minimal shape of an injected Keplr-compatible extension
 * (window.owallet, window.keplr).
 */
export interface InjectedCosmosProvider {
    enable?(chainId: string): Promise<void>;
    getKey?(chainId: string): Promise<{ isNanoLedger?: boolean }>;
    getOfflineSigner?(chainId: string): any;
    getOfflineSignerOnlyAmino?(chainId: string): any;
    getOfflineSignerAuto?(chainId: string): Promise<any>;
}

/**
 * Returns true when the active account of the extension is a Ledger account.
 * Ledger cannot sign SIGN_MODE_DIRECT, so such accounts must sign with Amino.
 * Any failure while reading the key is treated as "not Ledger" so that
 * regular accounts keep the existing behaviour.
 */
export async function isNanoLedgerAccount(
    provider: InjectedCosmosProvider | undefined,
    chainId: string
): Promise<boolean> {
    if (!provider || typeof provider.getKey !== 'function') return false;
    try {
        if (typeof provider.enable === 'function') {
            await provider.enable(chainId);
        }
        const key = await provider.getKey(chainId);
        return key?.isNanoLedger === true;
    } catch {
        return false;
    }
}

/**
 * Returns a signer that only exposes `signAmino`.
 *
 * cosmjs picks the sign mode with `isOfflineDirectSigner(signer)`
 * (i.e. `signer.signDirect !== undefined`), so the returned object
 * deliberately has no `signDirect` and cosmjs always signs with Amino.
 *
 * Preference: getOfflineSignerOnlyAmino -> getOfflineSignerAuto -> getOfflineSigner.
 */
export async function getAminoOnlySigner(
    provider: InjectedCosmosProvider,
    chainId: string
): Promise<OfflineAminoSigner> {
    let signer: any;
    if (typeof provider.getOfflineSignerOnlyAmino === 'function') {
        signer = await provider.getOfflineSignerOnlyAmino(chainId);
    } else if (typeof provider.getOfflineSignerAuto === 'function') {
        signer = await provider.getOfflineSignerAuto(chainId);
    } else if (typeof provider.getOfflineSigner === 'function') {
        signer = await provider.getOfflineSigner(chainId);
    }
    if (!signer || typeof signer.signAmino !== 'function') {
        throw new Error('Wallet extension does not provide an Amino signer');
    }
    return {
        getAccounts: () => signer.getAccounts(),
        signAmino: (signerAddress, signDoc) =>
            signer.signAmino(signerAddress, signDoc),
    };
}
