import { useState, useEffect, useCallback } from 'react';
import { Loader2, ScrollText, ChevronRight, X, Plus, Trash2, Info, Pencil } from 'lucide-react';
import { getTerritories } from '@/api/enums';
import { getCookie } from '@/api/data';
import { Toast } from '@/components/Toast';

type TabType = 'contracts' | 'payees';

interface Organization {
  created_at: string;
  id: string;
  name: string;
  parent: string;
  path: string;
  updated_at: string;
}

interface Contract {
  contract_referral: any[];
  id: string;
  matter_split: number;
  organization_id: string;
  organizations: Organization;
  parent_split: number;
  pay_parent: boolean;
}

interface ContractsResponse {
  data: Contract[];
  page: number;
  page_size: number;
  total_pages: number;
  total: number;
}

interface DetailedContract {
  active: boolean;
  all_assets: boolean;
  base_contract_id: string;
  contract_assets: Array<{
    asset_id: string;
    contract_id: string;
    id: string;
  }>;
  contract_base: {
    organization_id: string;
  };
  contract_payee: Array<{
    contract_id: string;
    id: string;
    payee: string;
    split: number;
  }>;
  end_date: string;
  id: string;
  name: string;
  start_date: string;
  territories: string[];
}

interface DetailedContractsResponse {
  data: DetailedContract[];
  page: number;
  page_size: number;
  total_pages: number;
  total: number;
}

interface Payee {
  id: string;
  name: string;
  email?: string;
}

interface PayeeResponse {
  data: Payee[];
}

interface Asset {
  asset_id: string;
  asset_type: string;
  custom_id: string;
  display_isrc: string | null;
  upc: string | null;
  artist: string | null;
  asset_title: string | null;
  label: string | null;
  episode_title: string | null;
  constituent_asset_id: string;
  asset_label: string;
  organization: string;
  organization_name: string;
}

export default function UserContracts() {
  const [activeTab, setActiveTab] = useState<TabType>('contracts');
  
  // Contracts state
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loadingContracts, setLoadingContracts] = useState(false);
  const [contractsError, setContractsError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Detail view state
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [detailedContracts, setDetailedContracts] = useState<DetailedContract[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailPage, setDetailPage] = useState(1);
  const [detailTotalPages, setDetailTotalPages] = useState(1);
  const [detailTotal, setDetailTotal] = useState(0);

  // Create subcontract state
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [contractName, setContractName] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [allAssets, setAllAssets] = useState(true);
  const [territories, setTerritories] = useState<string[]>(['Worldwide']);
  const [territoriesList, setTerritoriesList] = useState<any[]>([]);
  const [territoriesDropdownOpen, setTerritoriesDropdownOpen] = useState(false);
  const [territorySearch, setTerritorySearch] = useState('');
  const [contractPayees, setContractPayees] = useState<Array<{ payee: string; split: string }>>([{ payee: '', split: '' }]);
  const [contractAssets, setContractAssets] = useState<Asset[]>([]);
  const [assetSearchTerm, setAssetSearchTerm] = useState('');
  const [assetSearchResults, setAssetSearchResults] = useState<Asset[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [assetSearchDropdownOpen, setAssetSearchDropdownOpen] = useState(false);
  const [payees, setPayees] = useState<Payee[]>([]);
  const [loadingPayees, setLoadingPayees] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' | 'info' } | null>(null);

  // Delete confirmation state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [contractToDelete, setContractToDelete] = useState<string | null>(null);

  // Edit subcontract state
  const [editingContractId, setEditingContractId] = useState<string | null>(null);

  // Fetch contracts
  const fetchContracts = useCallback(async (page: number = 1) => {
    setLoadingContracts(true);
    setContractsError(null);
    try {
      const response = await fetch(`/api/contracts/base?page=${page}`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (response.ok) {
        const data: ContractsResponse = await response.json();
        setContracts(data.data || []);
        setCurrentPage(data.page);
        setTotalPages(data.total_pages);
        setTotal(data.total);
      } else {
        setContractsError('Failed to load contracts');
        setContracts([]);
      }
    } catch (error) {
      console.error('Failed to load contracts:', error);
      setContractsError('Failed to load contracts');
      setContracts([]);
    } finally {
      setLoadingContracts(false);
    }
  }, []);

  // Load contracts when tab changes to contracts
  useEffect(() => {
    if (activeTab === 'contracts' && !selectedContract) {
      // Data is already cleared and loading state set in handleTabChange
      fetchContracts(currentPage);
    }
  }, [activeTab, fetchContracts, currentPage, selectedContract]);

  // Fetch detailed contracts for an organization
  const fetchDetailedContracts = useCallback(async (orgId: string, page: number = 1) => {
    setLoadingDetails(true);
    setDetailsError(null);
    try {
      const response = await fetch(`/api/contracts/organization/${orgId}?page=${page}`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (response.ok) {
        const data: DetailedContractsResponse = await response.json();
        setDetailedContracts(data.data || []);
        setDetailPage(data.page);
        setDetailTotalPages(data.total_pages);
        setDetailTotal(data.total);
      } else {
        setDetailsError('Failed to load contract details');
        setDetailedContracts([]);
      }
    } catch (error) {
      console.error('Failed to load contract details:', error);
      setDetailsError('Failed to load contract details');
      setDetailedContracts([]);
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  // Handle viewing contract details
  const handleViewContract = (contract: Contract) => {
    setSelectedContract(contract);
    // Clear old data and set loading immediately to prevent flash
    setDetailedContracts([]);
    setLoadingDetails(true);
    fetchDetailedContracts(contract.organization_id);
  };

  // Handle back to list
  const handleBackToList = () => {
    setSelectedContract(null);
    setDetailedContracts([]);
    setDetailPage(1);
    // Set loading immediately to prevent flash when returning to list
    setContracts([]);
    setLoadingContracts(true);
  };

  // Handle tab change
  const handleTabChange = (tab: TabType) => {
    if (tab === 'contracts' && activeTab !== 'contracts') {
      // Clear old data and set loading immediately when switching to contracts tab
      setContracts([]);
      setLoadingContracts(true);
      setContractsError(null);
    }
    setActiveTab(tab);
  };

  // Fetch payees
  const fetchPayees = useCallback(async () => {
    setLoadingPayees(true);
    try {
      const response = await fetch('/api/payees', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (response.ok) {
        const data: PayeeResponse = await response.json();
        setPayees(data.data || []);
      }
    } catch (error) {
      console.error('Failed to load payees:', error);
    } finally {
      setLoadingPayees(false);
    }
  }, []);

  // Open create dialog
  const handleOpenCreateDialog = () => {
    setEditingContractId(null);
    setIsCreateDialogOpen(true);
    setToast(null);
    fetchPayees();
    // Reset form
    setContractName('');
    setStartDate(new Date().toISOString().split('T')[0]);
    setEndDate('');
    setIsActive(true);
    setAllAssets(true);
    setContractPayees([{ payee: '', split: '' }]);
    setContractAssets([]);
    setAssetSearchTerm('');
    setAssetSearchResults([]);
    setTerritorySearch('');
    // Fetch and set all territories
    fetchTerritoriesData();
  };

  // Open edit dialog prefilled with existing contract data
  const handleOpenEditDialog = (contract: DetailedContract) => {
    setEditingContractId(contract.id);
    setToast(null);
    fetchPayees();
    setContractName(contract.name);
    setStartDate(contract.start_date ? contract.start_date.split('T')[0] : new Date().toISOString().split('T')[0]);
    setEndDate(contract.end_date ? contract.end_date.split('T')[0] : '');
    setIsActive(contract.active);
    setAllAssets(contract.all_assets);
    setContractPayees(
      contract.contract_payee.length > 0
        ? contract.contract_payee.map(p => ({ payee: p.payee, split: String(p.split) }))
        : [{ payee: '', split: '' }]
    );
    setContractAssets(
      contract.contract_assets.map(a => ({
        asset_id: a.asset_id,
        asset_type: '',
        custom_id: '',
        display_isrc: null,
        upc: null,
        artist: null,
        asset_title: a.asset_id,
        label: null,
        episode_title: null,
        constituent_asset_id: '',
        asset_label: '',
        organization: '',
        organization_name: '',
      }))
    );
    setAssetSearchTerm('');
    setAssetSearchResults([]);
    setTerritorySearch('');
    setTerritories(contract.territories);
    fetchTerritoriesData().then(() => {
      // After fetching, re-apply the contract territories since fetchTerritoriesData selects all
      setTerritories(contract.territories);
    });
    setIsCreateDialogOpen(true);
  };

  // Fetch assets based on search term
  const fetchAssets = useCallback(async (searchTerm: string) => {
    if (!searchTerm || searchTerm.length < 2) {
      setAssetSearchResults([]);
      return;
    }

    setLoadingAssets(true);
    try {
      const response = await fetch(`/api/assets?search=${encodeURIComponent(searchTerm)}`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (response.ok) {
        const data = await response.json();
        // API returns array directly, not wrapped in data property
        setAssetSearchResults(Array.isArray(data) ? data : []);
      } else {
        setAssetSearchResults([]);
      }
    } catch (error) {
      console.error('Failed to search assets:', error);
      setAssetSearchResults([]);
    } finally {
      setLoadingAssets(false);
    }
  }, []);

  // Debounce asset search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (assetSearchTerm) {
        fetchAssets(assetSearchTerm);
      } else {
        setAssetSearchResults([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [assetSearchTerm, fetchAssets]);

  // Fetch territories
  const fetchTerritoriesData = async () => {
    const res = await getTerritories();
    if (res.ok && res.data) {
      setTerritoriesList(res.data);
      // Auto-select all territories
      setTerritories([...res.data]);
    }
  };

  // Handle click outside territories dropdown
  useEffect(() => {
    if (!territoriesDropdownOpen) return;
    
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (territoriesDropdownOpen && !target.closest('.territories-dropdown')) {
        setTerritoriesDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [territoriesDropdownOpen]);

  // Handle click outside asset search dropdown
  useEffect(() => {
    if (!assetSearchDropdownOpen) return;
    
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (assetSearchDropdownOpen && !target.closest('.asset-search-dropdown')) {
        setAssetSearchDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [assetSearchDropdownOpen]);

  // Create or update subcontract
  const handleCreateSubcontract = async () => {
    if (!selectedContract) return;

    setToast(null);
    setIsSubmitting(true);
    try {
      const csrf = getCookie('csrf');
      
      const payload: any = {
        base_contract_id: selectedContract.id,
        name: contractName,
        start_date: startDate,
        end_date: endDate || null,
        active: isActive,
        all_assets: allAssets,
        territories: territories.includes('Worldwide') ? ['Worldwide'] : territories,
        contract_payee: contractPayees
          .filter(p => p.payee && p.split)
          .map(p => ({ payee: p.payee, split: parseFloat(p.split) })),
      };

      if (!allAssets) {
        payload.contract_assets = contractAssets.map(a => ({ asset_id: a.asset_id }));
      }

      const isEditing = !!editingContractId;
      const url = isEditing ? `/api/contracts/${editingContractId}` : '/api/contracts';
      const method = isEditing ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setIsCreateDialogOpen(false);
        setEditingContractId(null);
        // Refresh the detailed contracts list
        fetchDetailedContracts(selectedContract.organization_id, detailPage);
      } else {
        const errorText = await response.text();
        let errorMessage = errorText;
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.detail || errorJson.message || errorText;
        } catch (e) {
          errorMessage = errorText;
        }
        
        console.error(`Failed to ${isEditing ? 'update' : 'create'} subcontract:`, errorMessage);
        setToast({ message: errorMessage || `Failed to ${isEditing ? 'update' : 'create'} subcontract`, type: 'error' });
      }
    } catch (error) {
      console.error(`Failed to ${editingContractId ? 'update' : 'create'} subcontract:`, error);
      setToast({ message: `Failed to ${editingContractId ? 'update' : 'create'} subcontract`, type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open delete dialog
  const handleOpenDeleteDialog = (contractId: string) => {
    setContractToDelete(contractId);
    setDeleteDialogOpen(true);
  };

  // Confirm delete
  const handleConfirmDelete = async () => {
    if (!contractToDelete) return;

    try {
      const csrf = getCookie('csrf');
      const response = await fetch(`/api/contracts/${contractToDelete}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
      });

      if (response.ok) {
        if (selectedContract) {
          fetchDetailedContracts(selectedContract.organization_id, detailPage);
        }
        setToast({ message: 'Subcontract deleted successfully', type: 'success' });
      } else {
        const errorText = await response.text();
        console.error('Failed to delete subcontract:', errorText);
        setToast({ message: 'Failed to delete subcontract', type: 'error' });
      }
    } catch (error) {
      console.error('Failed to delete subcontract:', error);
      setToast({ message: 'Failed to delete subcontract', type: 'error' });
    } finally {
      setDeleteDialogOpen(false);
      setContractToDelete(null);
    }
  };


  return (
    <div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
      {/* Header */}
      <div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
            <span className="text-orange-600">CONTRACTS</span> & PAYEES
          </h1>
          <p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
            Manage user contracts, subcontracts, and payees
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-8 border-b border-zinc-900">
        <div className="flex gap-8">
          <button
            onClick={() => handleTabChange('contracts')}
            className={`pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative ${
              activeTab === 'contracts'
                ? 'text-white'
                : 'text-zinc-600 hover:text-zinc-400'
            }`}
          >
            Contracts
            {activeTab === 'contracts' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600" />
            )}
          </button>
          <button
            onClick={() => handleTabChange('payees')}
            className={`pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative ${
              activeTab === 'payees'
                ? 'text-white'
                : 'text-zinc-600 hover:text-zinc-400'
            }`}
          >
            Payees
            {activeTab === 'payees' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600" />
            )}
          </button>
        </div>
      </div>

      {/* Contracts Tab Content */}
      {activeTab === 'contracts' && (
        <>
          {/* Breadcrumb */}
          {selectedContract && (
            <div className="mb-6 flex items-center gap-2 text-sm">
              <button
                onClick={handleBackToList}
                className="text-orange-600 hover:text-orange-400 font-bold uppercase tracking-wide transition-colors"
              >
                Contracts
              </button>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
              <span className="text-white font-bold uppercase tracking-wide">
                {selectedContract.organizations?.name || selectedContract.organization_id}
              </span>
            </div>
          )}

          {!selectedContract ? (
            <div className="min-h-[300px]">
            <div className="px-1 py-4 mb-4 border-b border-zinc-900">
              <div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
                <div>
                  {loadingContracts ? 'Loading...' : contracts.length === 0 ? 'No Contracts' : `Showing ${contracts.length} of ${total} contract${total !== 1 ? 's' : ''}`}
                </div>
                {!loadingContracts && contracts.length > 0 && totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        if (currentPage > 1) {
                          setCurrentPage(currentPage - 1);
                        }
                      }}
                      disabled={currentPage === 1}
                      className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      Previous
                    </button>
                    <span className="text-zinc-500 text-[10px] font-bold">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      onClick={() => {
                        if (currentPage < totalPages) {
                          setCurrentPage(currentPage + 1);
                        }
                      }}
                      disabled={currentPage === totalPages}
                      className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </div>

            {loadingContracts ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
              </div>
            ) : contractsError ? (
              <div className="flex items-center justify-center py-12 text-rose-500 font-bold uppercase tracking-wide">
                {contractsError}
              </div>
            ) : contracts.length === 0 ? (
              <div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
                <ScrollText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No Contracts Found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-[10px] uppercase tracking-widest text-zinc-600 border-b border-zinc-900">
                    <tr>
                      <th className="px-4 py-3 font-bold">ORGANIZATION</th>
                      <th className="px-4 py-3 font-bold">MATTER SPLIT</th>
                      <th className="px-4 py-3 font-bold">PAY PARENT</th>
                      <th className="px-4 py-3 font-bold">PARENT SPLIT</th>
                      <th className="px-4 py-3 font-bold">REFERRALS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900">
                    {contracts.map((contract) => (
                      <tr key={contract.id} className="group hover:bg-zinc-900/40 transition-colors">
                        <td className="px-4 py-3">
                          <button
                            onClick={() => handleViewContract(contract)}
                            className="text-white font-bold tracking-wide hover:text-orange-500 transition-colors text-left"
                          >
                            {contract.organizations?.name || contract.organization_id}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-orange-900/30 text-orange-500 border border-orange-900/50">
                              {contract.matter_split}%
                            </span>
                            <span className="text-zinc-500 text-xs">
                              (Org Split: {(100 - contract.matter_split).toFixed(1)}%)
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${
                            contract.pay_parent
                              ? 'bg-emerald-900/30 text-emerald-500 border-emerald-900/50'
                              : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                          }`}>
                            {contract.pay_parent ? 'YES' : 'NO'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {contract.pay_parent && contract.parent_split > 0 ? (
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-blue-900/30 text-blue-400 border border-blue-900/50">
                                {contract.parent_split}%
                              </span>
                              <span className="text-zinc-500 text-xs">
                                (Child: {(100 - contract.parent_split).toFixed(1)}%)
                              </span>
                            </div>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {contract.contract_referral.length > 0 ? (
                            <div className="flex flex-col gap-1">
                              {contract.contract_referral.map((ref: any) => (
                                <div key={ref.id} className="flex items-center gap-2 text-xs">
                                  <span className="text-zinc-400">
                                    {ref.payee}
                                  </span>
                                  <span className="text-zinc-600">•</span>
                                  <span className="text-orange-500 font-mono font-bold">
                                    {ref.split}%
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-zinc-600">No referrals</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          ) : (
            /* Detail View */
            <>
              {/* Contract Card */}
              <div className="mb-8 border border-zinc-800 bg-zinc-900/30 rounded-sm p-6">
                <h2 className="text-xl font-bold text-white uppercase tracking-wide mb-4">
                Contract Details
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                      Organization
                    </p>
                    <p className="text-white font-medium">
                      {selectedContract.organizations?.name || selectedContract.organization_id}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                      Matter Split
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-orange-900/30 text-orange-500 border border-orange-900/50">
                        {selectedContract.matter_split}%
                      </span>
                      <span className="text-zinc-500 text-xs">
                        (Org Split: {(100 - selectedContract.matter_split).toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                      Pay Parent
                    </p>
                    <span className={`inline-flex items-center px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${
                      selectedContract.pay_parent
                        ? 'bg-emerald-900/30 text-emerald-500 border-emerald-900/50'
                        : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                    }`}>
                      {selectedContract.pay_parent ? 'YES' : 'NO'}
                    </span>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">
                      Parent Split
                    </p>
                    {selectedContract.pay_parent && selectedContract.parent_split > 0 ? (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-blue-900/30 text-blue-400 border border-blue-900/50">
                          {selectedContract.parent_split}%
                        </span>
                        <span className="text-zinc-500 text-xs">
                          (Child: {(100 - selectedContract.parent_split).toFixed(1)}%)
                        </span>
                      </div>
                    ) : (
                      <span className="text-zinc-600">—</span>
                    )}
                  </div>
                </div>
                {selectedContract.contract_referral.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-zinc-800">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                      Referrals
                    </p>
                    <div className="flex flex-col gap-1">
                      {selectedContract.contract_referral.map((ref: any) => (
                        <div key={ref.id} className="flex items-center gap-2 text-sm">
                          <span className="text-zinc-400">
                            {ref.payee}
                          </span>
                          <span className="text-zinc-600">•</span>
                          <span className="text-orange-500 font-mono font-bold">
                            {ref.split}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Detailed Contracts Table */}
              <div className="min-h-[300px]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-white uppercase tracking-wide">
                    Subcontracts
                  </h3>
                  <button
                    onClick={handleOpenCreateDialog}
                    className="h-[38px] px-4 rounded-sm bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors focus:outline-none flex items-center justify-center gap-2"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Create Subcontract</span>
                  </button>
                </div>
                
                <div className="px-1 py-4 mb-4 border-b border-zinc-900">
                  <div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
                    <div>
                      {loadingDetails ? 'Loading...' : detailedContracts.length === 0 ? 'No subcontracts' : `Showing ${detailedContracts.length} of ${detailTotal} subcontract${detailTotal !== 1 ? 's' : ''}`}
                    </div>
                    {!loadingDetails && detailedContracts.length > 0 && detailTotalPages > 1 && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (detailPage > 1 && selectedContract) {
                              setDetailPage(detailPage - 1);
                              fetchDetailedContracts(selectedContract.organization_id, detailPage - 1);
                            }
                          }}
                          disabled={detailPage === 1}
                          className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          Previous
                        </button>
                        <span className="text-zinc-500 text-[10px] font-bold">
                          Page {detailPage} of {detailTotalPages}
                        </span>
                        <button
                          onClick={() => {
                            if (detailPage < detailTotalPages && selectedContract) {
                              setDetailPage(detailPage + 1);
                              fetchDetailedContracts(selectedContract.organization_id, detailPage + 1);
                            }
                          }}
                          disabled={detailPage === detailTotalPages}
                          className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {loadingDetails ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
                  </div>
                ) : detailsError ? (
                  <div className="flex items-center justify-center py-12 text-rose-500 font-bold uppercase tracking-wide">
                    {detailsError}
                  </div>
                ) : detailedContracts.length === 0 ? (
                  <div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
                    <ScrollText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No Contracts Found</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-[10px] uppercase tracking-widest text-zinc-600 border-b border-zinc-900">
                        <tr>
                          <th className="px-4 py-3 font-bold">NAME</th>
                          <th className="px-4 py-3 font-bold">STATUS</th>
                          <th className="px-4 py-3 font-bold">DATES</th>
                          <th className="px-4 py-3 font-bold">TERRITORIES</th>
                          <th className="px-4 py-3 font-bold">ASSETS</th>
                          <th className="px-4 py-3 font-bold">PAYEES</th>
                          <th className="px-4 py-3 font-bold"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900">
                        {detailedContracts.map((contract) => (
                          <tr key={contract.id} className="group hover:bg-zinc-900/40 transition-colors">
                            <td className="px-4 py-3">
                              <div className="text-white font-medium">{contract.name}</div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${
                                contract.active
                                  ? 'bg-emerald-900/30 text-emerald-500 border-emerald-900/50'
                                  : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                              }`}>
                                {contract.active ? 'ACTIVE' : 'INACTIVE'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-xs">
                                <div className="text-zinc-400">
                                  Start: <span className="text-white">{contract.start_date}</span>
                                </div>
                                <div className="text-zinc-400">
                                  End: {contract.end_date ? (
                                    <span className="text-white">{contract.end_date}</span>
                                  ) : (
                                    <span className="text-emerald-500 font-bold">Perpetual</span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {contract.territories.includes('Worldwide') ? (
                                  <span className="text-white text-xs">Worldwide</span>
                                ) : contract.territories.length > 4 ? (
                                  <span className="text-zinc-400 text-xs">{contract.territories.length} countries</span>
                                ) : (
                                  contract.territories.map((territory, idx) => (
                                    <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-medium bg-zinc-800 text-zinc-400 border border-zinc-700">
                                      {territory}
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {contract.all_assets ? (
                                <span className="text-orange-500 font-bold text-xs">ALL ASSETS</span>
                              ) : contract.contract_assets.length === 0 ? (
                                <span className="text-zinc-600 text-xs">0 assets</span>
                              ) : (
                                <div className="relative group/assets inline-block">
                                  <span className="text-zinc-400 text-xs cursor-default underline decoration-dotted decoration-zinc-600">
                                    {contract.contract_assets.length} asset{contract.contract_assets.length !== 1 ? 's' : ''}
                                  </span>
                                  <div className="pointer-events-none absolute bottom-full left-0 mb-2 z-[9999] hidden group-hover/assets:block">
                                    <div className="bg-zinc-900 border border-zinc-700 rounded-sm shadow-2xl p-3 min-w-max max-w-xs">
                                      <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">Asset IDs</p>
                                      <div className="flex flex-col gap-1">
                                        {contract.contract_assets.map((a) => (
                                          <span key={a.id} className="text-xs font-mono text-white">{a.asset_id}</span>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {contract.contract_payee.length > 0 ? (
                                <div className="flex flex-col gap-1">
                                  {contract.contract_payee.map((payee) => (
                                    <div key={payee.id} className="flex items-center gap-2 text-xs">
                                      <span className="text-zinc-400">
                                        {payee.payee}
                                      </span>
                                      <span className="text-zinc-600">•</span>
                                      <span className="text-orange-500 font-mono font-bold">
                                        {payee.split}%
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-zinc-600">No payees</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => handleOpenEditDialog(contract)}
                                  className="text-zinc-500 hover:text-orange-500 transition-colors p-1"
                                  title="Edit Subcontract"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleOpenDeleteDialog(contract.id)}
                                  className="text-zinc-500 hover:text-red-500 transition-colors p-1"
                                  title="Delete Subcontract"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteDialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-sm border border-zinc-800 bg-black shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 shrink-0">
              <h2 className="text-xl font-bold uppercase text-white tracking-wide">Delete Subcontract</h2>
              <button
                onClick={() => setDeleteDialogOpen(false)}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-zinc-400 text-sm mb-6">
                Are you sure you want to delete this subcontract? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setDeleteDialogOpen(false)}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 bg-red-900/30 border border-red-900/50 text-red-500 text-xs font-bold uppercase tracking-widest hover:bg-red-900/50 transition-colors rounded-sm"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payees Tab Content */}
      {activeTab === 'payees' && (
        <div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
          <p>Payees content coming soon...</p>
        </div>
      )}

      {/* Create Subcontract Dialog */}
      {isCreateDialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-hidden">
          <div className="w-full max-w-3xl rounded-sm border border-zinc-800 bg-black shadow-2xl flex flex-col max-h-[90vh]">
            {/* Dialog Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 shrink-0">
              <h2 className="text-xl font-bold uppercase text-white tracking-wide">{editingContractId ? 'Edit Subcontract' : 'Create Subcontract'}</h2>
              <button
                onClick={() => { setIsCreateDialogOpen(false); setEditingContractId(null); }}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Dialog Body */}
            <div className="px-6 py-6 space-y-6 overflow-y-auto overflow-x-hidden flex-1 w-full">
              {/* Subcontract Name */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Subcontract Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={contractName}
                  onChange={(e) => setContractName(e.target.value)}
                  placeholder="Enter contract name"
                  className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500"
                />
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                    Start Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                    <span className="inline-flex items-center gap-1">
                      End Date
                      <div className="relative group inline-flex">
                        <Info className="h-3 w-3 text-zinc-500 cursor-help" />
                        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-black border border-zinc-800 text-white text-xs rounded-sm shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96">
                          Optional: Leave unselected for a perpetual contract
                          <div className="absolute right-full top-1/2 -translate-y-1/2 -mr-1 border-4 border-transparent border-r-zinc-800"></div>
                        </div>
                      </div>
                    </span>
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Active Status */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsActive(!isActive)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-1 focus:ring-orange-600 focus:ring-offset-2 focus:ring-offset-black ${
                    isActive ? 'bg-orange-600' : 'bg-zinc-800'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isActive ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <label className="text-sm text-white font-medium">
                  {isActive ? 'Active Subcontract' : 'Inactive Subcontract'}
                </label>
              </div>

              {/* All Assets */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAllAssets(!allAssets)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-1 focus:ring-orange-600 focus:ring-offset-2 focus:ring-offset-black ${
                    allAssets ? 'bg-orange-600' : 'bg-zinc-800'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      allAssets ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <label className="text-sm text-white font-medium">
                  All Assets
                </label>
              </div>

              {/* Assets (if not all assets) */}
              {!allAssets && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                    Assets <span className="text-red-500">*</span>
                  </label>
                  
                  {/* Selected Assets Chips */}
                  {contractAssets.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      {contractAssets.map((asset, index) => {
                        const displayArtist = asset.artist && asset.artist.trim() !== '' ? asset.artist : null;
                        
                        return (
                          <div
                            key={index}
                            className="inline-flex items-center gap-2 px-3 py-1.5 bg-orange-600 text-white rounded-full text-sm"
                          >
                            <span className="font-medium">
                              {asset.asset_id}
                              {displayArtist && ` - ${displayArtist}`}
                            </span>
                            <button
                              onClick={() => {
                                const newAssets = contractAssets.filter((_, i) => i !== index);
                                setContractAssets(newAssets);
                              }}
                              className="hover:bg-orange-700 rounded-full p-0.5 transition-colors"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Asset Search Bar */}
                  <div className="relative asset-search-dropdown">
                    <input
                      type="text"
                      value={assetSearchTerm}
                      onChange={(e) => {
                        setAssetSearchTerm(e.target.value);
                        setAssetSearchDropdownOpen(true);
                      }}
                      onFocus={() => setAssetSearchDropdownOpen(true)}
                      placeholder="Search for assets..."
                      className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500"
                    />
                    
                    {assetSearchDropdownOpen && (assetSearchTerm.length >= 2 || loadingAssets) && (
                      <div className="absolute z-10 w-full mt-1 max-h-64 bg-black border border-zinc-800 rounded-sm shadow-lg overflow-auto">
                        {loadingAssets ? (
                          <div className="px-4 py-3 text-zinc-500 flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Searching...
                          </div>
                        ) : assetSearchResults.length === 0 ? (
                          <div className="px-4 py-3 text-zinc-500">
                            No assets found
                          </div>
                        ) : (
                          assetSearchResults.map((asset) => {
                            const isSelected = contractAssets.some(a => a.asset_id === asset.asset_id);
                            const displayTitle = asset.asset_title || asset.episode_title || 'Untitled Asset';
                            const displayArtist = asset.artist && asset.artist.trim() !== '' ? asset.artist : null;
                            
                            return (
                              <div
                                key={asset.asset_id}
                                onClick={() => {
                                  if (!isSelected) {
                                    setContractAssets([...contractAssets, asset]);
                                    setAssetSearchTerm('');
                                    setAssetSearchDropdownOpen(false);
                                  }
                                }}
                                className={`px-4 py-3 cursor-pointer transition-colors border-b border-zinc-900 last:border-b-0 ${
                                  isSelected
                                    ? 'bg-zinc-900 text-zinc-600 cursor-not-allowed'
                                    : 'hover:bg-zinc-900 text-white'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-sm truncate">{displayTitle}</div>
                                    {displayArtist && (
                                      <div className="text-xs text-zinc-400 mt-0.5 truncate">{displayArtist}</div>
                                    )}
                                    <div className="flex items-center gap-2 mt-1">
                                      <span className="text-xs text-zinc-600">{asset.asset_id}</span>
                                      <span className="text-xs text-orange-500 font-bold">{asset.asset_type}</span>
                                    </div>
                                    {asset.organization_name && (
                                      <div className="text-xs text-zinc-500 mt-0.5 truncate">{asset.organization_name}</div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Territories */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Territories <span className="text-red-500">*</span>
                </label>
                <div className="relative territories-dropdown">
                  <div
                    onClick={() => setTerritoriesDropdownOpen(!territoriesDropdownOpen)}
                    className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide cursor-pointer flex items-center"
                  >
                    {territories.length === 0 ? (
                      <span className="text-zinc-700">Select territories...</span>
                    ) : territories.includes('Worldwide') ? (
                      <span className="text-white">Worldwide</span>
                    ) : (
                      <span className="text-white">{territories.length} {territories.length === 1 ? 'territory' : 'territories'} selected</span>
                    )}
                  </div>
                  {territoriesDropdownOpen && (
                    <div className="absolute z-10 w-full mt-1 max-h-64 bg-black border border-zinc-800 rounded-sm shadow-lg">
                      {territoriesList.length === 0 ? (
                        <div className="px-4 py-2 text-zinc-500">Loading territories...</div>
                      ) : (
                        <>
                          <div className="p-2 border-b border-zinc-800">
                            <input
                              type="text"
                              value={territorySearch}
                              onChange={(e) => setTerritorySearch(e.target.value)}
                              placeholder="Search territories..."
                              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-orange-600 text-sm"
                            />
                          </div>
                          <div className="max-h-52 overflow-auto p-2">
                            <div className="grid grid-cols-2 gap-2">
                              {territoriesList
                                .filter((territory) => 
                                  territory.toLowerCase().includes(territorySearch.toLowerCase())
                                )
                                .map((territory) => {
                                const isSelected = territories.includes(territory);
                                return (
                                  <div
                                    key={territory}
                                    onClick={() => {
                                      if (territory === 'Worldwide') {
                                        // If Worldwide is clicked
                                        if (isSelected) {
                                          // Deselect all territories
                                          setTerritories([]);
                                        } else {
                                          // Select all territories
                                          setTerritories([...territoriesList]);
                                        }
                                      } else {
                                        // Regular territory clicked
                                        let newTerritories: string[];
                                        if (isSelected) {
                                          // Deselecting a territory - remove it and Worldwide
                                          newTerritories = territories.filter(code => code !== territory && code !== 'Worldwide');
                                        } else {
                                          // Selecting a territory
                                          newTerritories = [...territories, territory];
                                          // Check if all non-Worldwide territories are now selected
                                          const nonWorldwideTerritories = territoriesList.filter(t => t !== 'Worldwide');
                                          const allSelected = nonWorldwideTerritories.every(t => newTerritories.includes(t));
                                          if (allSelected && !newTerritories.includes('Worldwide')) {
                                            newTerritories.push('Worldwide');
                                          }
                                        }
                                        setTerritories(newTerritories);
                                      }
                                    }}
                                    className={`px-3 py-2 rounded-sm cursor-pointer transition-all text-sm font-medium ${
                                      isSelected
                                        ? 'bg-orange-600 text-white shadow-md'
                                        : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white'
                                    }`}
                                  >
                                    {territory}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Payees */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Payees <span className="text-red-500">*</span>
                </label>
                <div className="space-y-3">
                  {contractPayees.map((payeeEntry, index) => (
                    <div key={index} className="flex gap-2">
                      <select
                        value={payeeEntry.payee}
                        onChange={(e) => {
                          const newPayees = [...contractPayees];
                          newPayees[index].payee = e.target.value;
                          setContractPayees(newPayees);
                        }}
                        className="flex-1 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500"
                      >
                        <option value="">Select Payee</option>
                        {loadingPayees ? (
                          <option disabled>Loading...</option>
                        ) : (
                          payees.map((payee) => (
                            <option key={payee.id} value={payee.id}>
                              {payee.name}
                            </option>
                          ))
                        )}
                      </select>
                      <input
                        type="number"
                        value={payeeEntry.split}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Allow empty string or validate range
                          if (value === '' || (parseFloat(value) >= 0 && parseFloat(value) <= 100)) {
                            const newPayees = [...contractPayees];
                            newPayees[index].split = value;
                            setContractPayees(newPayees);
                          }
                        }}
                        placeholder="Split %"
                        min="0"
                        max="100"
                        step="0.1"
                        className="w-32 px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500"
                      />
                      {contractPayees.length > 1 && (
                        <button
                          onClick={() => {
                            const newPayees = contractPayees.filter((_, i) => i !== index);
                            setContractPayees(newPayees);
                          }}
                          className="px-3 py-2 text-zinc-500 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={() => setContractPayees([...contractPayees, { payee: '', split: '' }])}
                    className="text-orange-500 hover:text-orange-400 text-sm font-bold uppercase tracking-wide transition-colors flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Add Payee
                  </button>
                  {/* Organization Payee Calculation */}
                  <div className="mt-4 pt-4 border-t border-zinc-800">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-zinc-400 font-medium">To Organization Payee:</span>
                      <span className={(() => {
                        const totalPayees = contractPayees.reduce((sum, p) => {
                          const val = parseFloat(p.split);
                          return sum + (isNaN(val) ? 0 : val);
                        }, 0);
                        const orgPercentage = 100 - totalPayees;
                        return orgPercentage < 0 || orgPercentage > 100 ? 'text-red-500 font-bold' : 'text-white font-bold';
                      })()}>
                        {(() => {
                          const totalPayees = contractPayees.reduce((sum, p) => {
                            const val = parseFloat(p.split);
                            return sum + (isNaN(val) ? 0 : val);
                          }, 0);
                          const orgPercentage = 100 - totalPayees;
                          return `${orgPercentage.toFixed(1)}%`;
                        })()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Dialog Footer */}
            <div className="flex items-center justify-end gap-4 px-6 py-4 border-t border-zinc-800 shrink-0">
              <button
                onClick={() => { setIsCreateDialogOpen(false); setEditingContractId(null); }}
                className="px-6 py-2 rounded-sm border border-zinc-700 text-white text-sm font-bold uppercase tracking-widest hover:bg-zinc-900 transition-colors"
                type="button"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateSubcontract}
                type="button"
                className="px-6 py-2 rounded-sm bg-orange-600 text-white text-sm font-bold uppercase tracking-widest hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                disabled={(() => {
                  const totalPayees = contractPayees.reduce((sum, p) => {
                    const val = parseFloat(p.split);
                    return sum + (isNaN(val) ? 0 : val);
                  }, 0);
                  const orgPercentage = 100 - totalPayees;
                  const isOrgPercentageValid = orgPercentage >= 0 && orgPercentage <= 100;
                  
                  // Check assets validity
                  const isAssetsValid = allAssets || contractAssets.length > 0;

                  return isSubmitting || !contractName || !startDate || !contractPayees.some(p => p.payee && p.split) || !isOrgPercentageValid || !isAssetsValid;
                })()}
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting
                  ? (editingContractId ? 'Saving...' : 'Creating...')
                  : (editingContractId ? 'Save Changes' : 'Create Subcontract')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
