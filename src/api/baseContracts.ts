import { getCookie } from '@/api/data';
import type { DataResponse } from '@/api/data';

export interface ContractReferral {
  id: string;
  base_contract_id: string;
  payee: string;
  split: number;
}

export interface BaseContract {
  id: string;
  organization_id: string;
  matter_split: number;
  pay_parent: boolean;
  parent_split: number;
  contract_referral: ContractReferral[];
  organizations?: {
    name: string;
  };
}

export interface PaginatedBaseContractsResponse {
  data: BaseContract[];
  page: number;
  page_size: number;
  total_pages: number;
  total: number;
}

export async function getBaseContracts(
  page: number = 1,
  pageSize: number = 50,
  search?: string
): Promise<DataResponse<PaginatedBaseContractsResponse>> {
  const csrf = getCookie('csrf');
  const origin = (typeof window !== 'undefined' && window.location?.origin) 
    ? window.location.origin 
    : 'http://localhost';
  const url = new URL('/api/admin/base-contracts', origin);
  
  url.searchParams.set('page', page.toString());
  url.searchParams.set('page_size', pageSize.toString());
  if (search) {
    url.searchParams.set('search', search);
  }

  try {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {})
      }
    });

    if (!res.ok) {
      return { ok: false };
    }

    const data = await res.json();
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}
