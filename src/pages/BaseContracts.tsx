import { useState, useEffect, useRef, useCallback } from 'react';
import { ScrollText, X, Loader2, Trash2, Pencil } from 'lucide-react';
import type { OrganizationResult } from '@/api/data';
import { getCookie } from '@/api/data';
import { useToast } from '@/components/Toast';
import { getBaseContracts, type BaseContract } from '@/api/baseContracts';

interface PayeeResult {
  id: string;
  name: string;
  email: string;
}

type TabType = 'contracts' | 'payees';

export default function BaseContracts() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<TabType>('contracts');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isPayeeDialogOpen, setIsPayeeDialogOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<BaseContract | null>(null);
  const [selectedOrganization, setSelectedOrganization] = useState<OrganizationResult | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationResult[]>([]);
  const [loadingOrganizations, setLoadingOrganizations] = useState(false);
  const [organizationSearch, setOrganizationSearch] = useState<string>('');
  const [organizationDropdownOpen, setOrganizationDropdownOpen] = useState(false);
  const organizationDropdownRef = useRef<HTMLDivElement>(null);
  const organizationSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [payees, setPayees] = useState<PayeeResult[]>([]);
  const [loadingPayees, setLoadingPayees] = useState(false);
  const [payeeSearch, setPayeeSearch] = useState<string>('');
  const [activePayeeDropdownIndex, setActivePayeeDropdownIndex] = useState<number | null>(null);
  // const payeeDropdownRef = useRef<HTMLDivElement>(null); // We'll manage refs inside the map or handle click outside globally better

  // Payees table state
  const [payeesTableData, setPayeesTableData] = useState<PayeeResult[]>([]);
  const [loadingPayeesTable, setLoadingPayeesTable] = useState(false);
  const [payeesTableSearch, setPayeesTableSearch] = useState<string>('');
  const [debouncedPayeesTableSearch, setDebouncedPayeesTableSearch] = useState<string>('');
  const payeesTableSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [deletingPayeeIds, setDeletingPayeeIds] = useState<Set<string>>(new Set());
  const [deletePayeeDialogOpen, setDeletePayeeDialogOpen] = useState(false);
  const [payeeToDelete, setPayeeToDelete] = useState<PayeeResult | null>(null);
  const [deleteContractDialogOpen, setDeleteContractDialogOpen] = useState(false);
  const [contractToDelete, setContractToDelete] = useState<BaseContract | null>(null);

  const [matterSplit, setMatterSplit] = useState<string>('');
  const [payParent, setPayParent] = useState(false);
  const [parentSplit, setParentSplit] = useState<string>('0');
  const [referrals, setReferrals] = useState<{ payee: PayeeResult | null; split: string }[]>([]);
  const payeeSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Payee form state
  const [payeeName, setPayeeName] = useState<string>('');
  const [payeeOrganization, setPayeeOrganization] = useState<OrganizationResult | null>(null);
  const [payeeWithinOrganization, setPayeeWithinOrganization] = useState<OrganizationResult | null>(null);
  const [payeeOrgSearch, setPayeeOrgSearch] = useState<string>('');
  const [payeeOrgDropdownOpen, setPayeeOrgDropdownOpen] = useState(false);
  const [payeeWithinOrgSearch, setPayeeWithinOrgSearch] = useState<string>('');
  const [payeeWithinOrgDropdownOpen, setPayeeWithinOrgDropdownOpen] = useState(false);
  const payeeOrgDropdownRef = useRef<HTMLDivElement>(null);
  const payeeWithinOrgDropdownRef = useRef<HTMLDivElement>(null);

  // Base Contracts table state
  const [baseContracts, setBaseContracts] = useState<BaseContract[]>([]);
  const [loadingContracts, setLoadingContracts] = useState(false);
  const [contractsError, setContractsError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [payeeLookup, setPayeeLookup] = useState<Record<string, string>>({});
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch organizations with search support
  const fetchOrganizations = useCallback(async (search: string = '') => {
    setLoadingOrganizations(true);
    try {
      const queryParams = new URLSearchParams();
      if (search) queryParams.append('search', search);

      const response = await fetch('/api/organizations?' + queryParams.toString(), {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        if (data?.data) {
          setOrganizations(data.data);
        }
      }
    } catch (error) {
      console.error('Failed to load organizations:', error);
    } finally {
      setLoadingOrganizations(false);
    }
  }, []);

  // Fetch payees with search support
  const fetchPayees = useCallback(async (search: string = '') => {
    setLoadingPayees(true);
    try {
      const queryParams = new URLSearchParams();
      if (search) queryParams.append('search', search);

      const response = await fetch('/api/admin/payees?' + queryParams.toString(), {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        if (data?.data) {
          setPayees(data.data);
        }
      }
    } catch (error) {
      console.error('Failed to load payees:', error);
    } finally {
      setLoadingPayees(false);
    }
  }, []);

  // Load base contracts
  const loadBaseContracts = useCallback(async (page: number = 1) => {
    setLoadingContracts(true);
    setContractsError(null);
    try {
      const response = await getBaseContracts(page, 50, debouncedSearch || undefined);
      if (response.ok && response.data) {
        setBaseContracts(response.data.data);
        setCurrentPage(response.data.page);
        setTotalPages(response.data.total_pages);
        setTotal(response.data.total);

        // Build payee lookup
        const payeeIds = new Set<string>();
        
        response.data.data.forEach(contract => {
          contract.contract_referral.forEach(ref => {
            payeeIds.add(ref.payee);
          });
        });

        // Fetch payee names
        if (payeeIds.size > 0) {
          const payeeResponse = await fetch('/api/admin/payees', {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
          });
          if (payeeResponse.ok) {
            const payeeData = await payeeResponse.json();
            if (payeeData?.data) {
              const lookup: Record<string, string> = {};
              payeeData.data.forEach((payee: PayeeResult) => {
                lookup[payee.id] = payee.name;
              });
              setPayeeLookup(lookup);
            }
          }
        }
      } else {
        setContractsError('Failed to load base contracts');
      }
    } catch (error) {
      console.error('Error loading base contracts:', error);
      setContractsError('An error occurred while loading base contracts');
    } finally {
      setLoadingContracts(false);
    }
  }, [debouncedSearch]);

  // Load payees table data
  const loadPayeesTable = useCallback(async (search: string = '') => {
    setLoadingPayeesTable(true);
    try {
      const queryParams = new URLSearchParams();
      if (search) queryParams.append('search', search);

      const response = await fetch('/api/admin/payees?' + queryParams.toString(), {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (response.ok) {
        const data = await response.json();
        if (data?.data) {
          setPayeesTableData(data.data);
        }
      }
    } catch (error) {
      console.error('Failed to load payees table:', error);
    } finally {
      setLoadingPayeesTable(false);
    }
  }, []);

  // Load base contracts on mount
  useEffect(() => {
    loadBaseContracts(currentPage);
  }, []);

  // Debounced search effect
  useEffect(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 500);
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [search]);

  // Reload when debounced search changes
  useEffect(() => {
    setCurrentPage(1);
    loadBaseContracts(1);
  }, [debouncedSearch]);

  // Debounced search for payees table
  useEffect(() => {
    if (payeesTableSearchDebounceRef.current) {
      clearTimeout(payeesTableSearchDebounceRef.current);
    }
    payeesTableSearchDebounceRef.current = setTimeout(() => {
      setDebouncedPayeesTableSearch(payeesTableSearch.trim());
    }, 500);
    return () => {
      if (payeesTableSearchDebounceRef.current) {
        clearTimeout(payeesTableSearchDebounceRef.current);
      }
    };
  }, [payeesTableSearch]);

  // Load payees table when tab changes or search changes
  useEffect(() => {
    if (activeTab === 'payees') {
      loadPayeesTable(debouncedPayeesTableSearch);
    }
  }, [activeTab, debouncedPayeesTableSearch, loadPayeesTable]);

  // Handle edit base contract
  const handleEdit = async (contract: BaseContract) => {
    setEditingContract(contract);
    
    // Find and set the organization
    const org = organizations.find(o => o.id === contract.organization_id);
    if (!org) {
      // Fetch the specific organization if not in the list
      try {
        const response = await fetch('/api/organizations', {
          method: 'GET',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });
        if (response.ok) {
          const data = await response.json();
          const foundOrg = data.data?.find((o: OrganizationResult) => o.id === contract.organization_id);
          if (foundOrg) {
            setSelectedOrganization(foundOrg);
          }
        }
      } catch (error) {
        console.error('Failed to load organization:', error);
      }
    } else {
      setSelectedOrganization(org);
    }
    
    // Set form values
    setMatterSplit(contract.matter_split.toString());
    setPayParent(contract.pay_parent);
    setParentSplit(contract.parent_split?.toString() || '0');
    
    // Set referrals with full payee objects
    const referralsWithPayees = await Promise.all(
      contract.contract_referral.map(async (ref) => {
        const payee = payees.find(p => p.id === ref.payee);
        if (payee) {
          return { payee, split: ref.split.toString() };
        }
        // If payee not in current list, fetch all payees
        return { payee: { id: ref.payee, name: payeeLookup[ref.payee] || ref.payee, email: '' }, split: ref.split.toString() };
      })
    );
    setReferrals(referralsWithPayees);
    
    setIsEditDialogOpen(true);
  };

  // Handle delete payee - opens confirmation dialog
  const handleDeletePayee = (payee: PayeeResult) => {
    setPayeeToDelete(payee);
    setDeletePayeeDialogOpen(true);
  };

  // Confirm delete payee
  const handleDeletePayeeConfirm = async () => {
    if (!payeeToDelete) return;

    setDeletingPayeeIds(prev => new Set(prev).add(payeeToDelete.id));
    setDeletePayeeDialogOpen(false);

    try {
      const csrf = getCookie('csrf');
      const response = await fetch(`/api/admin/payees/${payeeToDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
        },
      });

      if (response.ok) {
        showToast('Payee deleted successfully', 'success');
        loadPayeesTable(debouncedPayeesTableSearch);
      } else {
        const errorData = await response.json().catch(() => ({}));
        showToast(errorData?.error || 'Failed to delete payee', 'error');
      }
    } catch (error) {
      console.error('Error deleting payee:', error);
      showToast('An error occurred while deleting the payee', 'error');
    } finally {
      setDeletingPayeeIds(prev => {
        const next = new Set(prev);
        next.delete(payeeToDelete.id);
        return next;
      });
      setPayeeToDelete(null);
    }
  };

  // Cancel delete payee
  const handleDeletePayeeCancel = () => {
    setDeletePayeeDialogOpen(false);
    setPayeeToDelete(null);
  };

  // Handle delete base contract - opens confirmation dialog
  const handleDelete = (contract: BaseContract) => {
    setContractToDelete(contract);
    setDeleteContractDialogOpen(true);
  };

  // Confirm delete base contract
  const handleDeleteContractConfirm = async () => {
    if (!contractToDelete) return;

    setDeletingIds(prev => new Set(prev).add(contractToDelete.id));
    setDeleteContractDialogOpen(false);

    try {
      const csrf = getCookie('csrf');
      const response = await fetch(`/api/admin/base-contracts/${contractToDelete.organization_id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        },
      });

      if (response.ok) {
        showToast('Base contract deleted successfully', 'success');
        loadBaseContracts(currentPage);
      } else {
        const errorData = await response.json().catch(() => ({}));
        showToast(errorData?.error || 'Failed to delete base contract', 'error');
      }
    } catch (error) {
      console.error('Error deleting base contract:', error);
      showToast('An error occurred while deleting the base contract', 'error');
    } finally {
      setDeletingIds(prev => {
        const next = new Set(prev);
        next.delete(contractToDelete.id);
        return next;
      });
      setContractToDelete(null);
    }
  };

  // Cancel delete base contract
  const handleDeleteContractCancel = () => {
    setDeleteContractDialogOpen(false);
    setContractToDelete(null);
  };

  // Load organizations when dialog opens and when search changes
  useEffect(() => {
    if (!isDialogOpen) return;

    if (organizationSearchDebounceRef.current) {
      clearTimeout(organizationSearchDebounceRef.current);
    }

    organizationSearchDebounceRef.current = setTimeout(() => {
      fetchOrganizations(organizationSearch);
    }, 300);

    return () => {
      if (organizationSearchDebounceRef.current) {
        clearTimeout(organizationSearchDebounceRef.current);
      }
    };
  }, [isDialogOpen, organizationSearch, fetchOrganizations]);

  // Load payees when search changes (if dropdown is active) or initial
  useEffect(() => {
      if (payeeSearchDebounceRef.current) {
        clearTimeout(payeeSearchDebounceRef.current);
      }
      payeeSearchDebounceRef.current = setTimeout(() => {
        fetchPayees(payeeSearch);
      }, 300);
      return () => {
        if (payeeSearchDebounceRef.current) clearTimeout(payeeSearchDebounceRef.current);
      };
  }, [payeeSearch, fetchPayees]);

  // Handle click outside organization dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (organizationDropdownRef.current && !organizationDropdownRef.current.contains(event.target as Node)) {
        setOrganizationDropdownOpen(false);
      }
      if (payeeOrgDropdownRef.current && !payeeOrgDropdownRef.current.contains(event.target as Node)) {
        setPayeeOrgDropdownOpen(false);
      }
      if (payeeWithinOrgDropdownRef.current && !payeeWithinOrgDropdownRef.current.contains(event.target as Node)) {
        setPayeeWithinOrgDropdownOpen(false);
      }
      // Also close payee dropdown if clicking outside
      // Note: This simple check might be tricky with multiple dropdowns. 
      // A better way is to attach a ref to the specific dropdown container being rendered.
      if (activePayeeDropdownIndex !== null) {
          const dropdownEl = document.getElementById(`payee-dropdown-${activePayeeDropdownIndex}`);
          const buttonEl = document.getElementById(`payee-button-${activePayeeDropdownIndex}`);
          if (dropdownEl && !dropdownEl.contains(event.target as Node) && buttonEl && !buttonEl.contains(event.target as Node)) {
              setActivePayeeDropdownIndex(null);
          }
      }
    };

    if (organizationDropdownOpen || activePayeeDropdownIndex !== null || payeeOrgDropdownOpen || payeeWithinOrgDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [organizationDropdownOpen, activePayeeDropdownIndex, payeeOrgDropdownOpen, payeeWithinOrgDropdownOpen]);

  const filteredOrganizations = organizations;
  const filteredPayees = payees;

  return (
    <div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
      {/* Header */}
      <div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
            <span className="text-orange-600">CONTRACTS</span> & PAYEES
          </h1>
          <p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
            Manage base contracts and payees
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-8 border-b border-zinc-900">
        <div className="flex gap-8">
          <button
            onClick={() => setActiveTab('contracts')}
            className={`pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative ${
              activeTab === 'contracts'
                ? 'text-white'
                : 'text-zinc-600 hover:text-zinc-400'
            }`}
          >
            Base Contracts
            {activeTab === 'contracts' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('payees')}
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

      {/* Base Contracts Tab Content */}
      {activeTab === 'contracts' && (
        <>
      {/* Search bar */}
      <div className="mb-8 flex items-end justify-between gap-6">
        <div className="flex-1 max-w-md">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
          <div className="relative group">
            <svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="SEARCH BASE CONTRACTS & PAYEES..."
              className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
            />
          </div>
        </div>
        <div className="flex flex-col">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">ACTIONS</label>
          <button
            type="button"
            onClick={() => setIsDialogOpen(true)}
            className="h-[38px] px-4 rounded-sm bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors focus:outline-none flex items-center justify-center gap-2"
          >
            <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Create Base Contract</span>
          </button>
        </div>
      </div>

      {/* Base Contracts Table */}
      <div className="min-h-[300px]">
        <div className="px-1 py-4 mb-4 border-b border-zinc-900">
          <div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
            <div>
              {loadingContracts ? 'Loading...' : baseContracts.length === 0 ? 'No Base Contracts' : `Showing ${baseContracts.length} of ${total} base contract${total !== 1 ? 's' : ''}`}
            </div>
            {!loadingContracts && baseContracts.length > 0 && totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (currentPage > 1) {
                      setCurrentPage(currentPage - 1);
                      loadBaseContracts(currentPage - 1);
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
                      loadBaseContracts(currentPage + 1);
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
        ) : baseContracts.length === 0 ? (
          <div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
            <ScrollText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No Base Contracts Found</p>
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
                  <th className="px-4 py-3 font-bold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {baseContracts.map((contract) => (
                  <tr key={contract.id} className="group hover:bg-zinc-900/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-white font-bold tracking-wide">
                        {contract.organizations?.name || contract.organization_id}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-orange-900/30 text-orange-500 border border-orange-900/50">
                          {contract.matter_split}%
                        </span>
                        <span className="text-zinc-500 text-xs">
                          (Org: {(100 - contract.matter_split).toFixed(1)}%)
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
                          {contract.contract_referral.map((ref) => (
                            <div key={ref.id} className="flex items-center gap-2 text-xs">
                              <span className="text-zinc-400">
                                {payeeLookup[ref.payee] || ref.payee}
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
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEdit(contract)}
                          className="p-2 text-zinc-600 hover:text-orange-500 transition-colors"
                          title="Edit Base Contract"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(contract)}
                          disabled={deletingIds.has(contract.id)}
                          className="p-2 text-zinc-600 hover:text-rose-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Delete Base Contract"
                        >
                          {deletingIds.has(contract.id) ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom pagination */}
        {!loadingContracts && !contractsError && baseContracts.length > 0 && totalPages > 1 && (
          <div className="mt-8 pt-4 border-t border-zinc-900">
            <div className="flex items-center justify-between text-zinc-600 font-medium text-xs tracking-wide uppercase">
              <div>
                Showing {baseContracts.length} of {total} base contract{total !== 1 ? 's' : ''}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (currentPage > 1) {
                      setCurrentPage(currentPage - 1);
                      loadBaseContracts(currentPage - 1);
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
                      loadBaseContracts(currentPage + 1);
                    }
                  }}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
        </>
      )}

      {/* Payees Tab Content */}
      {activeTab === 'payees' && (
        <>
      {/* Search bar */}
      <div className="mb-8 flex items-end justify-between gap-6">
        <div className="flex-1 max-w-md">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
          <div className="relative group">
            <svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input
              value={payeesTableSearch}
              onChange={(e) => setPayeesTableSearch(e.target.value)}
              placeholder="SEARCH PAYEES..."
              className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
            />
          </div>
        </div>
        <div className="flex flex-col">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">ACTIONS</label>
          <button
            type="button"
            onClick={() => setIsPayeeDialogOpen(true)}
            className="h-[38px] px-4 rounded-sm bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors focus:outline-none flex items-center justify-center gap-2"
          >
            <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Create Payee</span>
          </button>
        </div>
      </div>

      {/* Payees Table */}
      <div className="min-h-[400px]">
        {loadingPayeesTable ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : payeesTableData.length === 0 ? (
          <div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
            <ScrollText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No Payees Found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[10px] uppercase tracking-widest text-zinc-600 border-b border-zinc-900">
                <tr>
                  <th className="px-4 py-3 font-bold">NAME</th>
                  <th className="px-4 py-3 font-bold text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {payeesTableData.map((payee) => (
                  <tr key={payee.id} className="group hover:bg-zinc-900/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-white font-medium">{payee.name}</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeletePayee(payee)}
                        disabled={deletingPayeeIds.has(payee.id)}
                        className="inline-flex items-center justify-center p-1.5 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Delete payee"
                      >
                        {deletingPayeeIds.has(payee.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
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

      {/* Create Base Contract Dialog */}
      {isDialogOpen && (
        <div style={{ marginTop: "0px" }} className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-4xl rounded-none border border-zinc-800 bg-black shadow-2xl my-8">
            {/* Dialog Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
                  <ScrollText className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold uppercase text-white tracking-wide">Create Base Contract</h2>
              </div>
              <button
                onClick={() => setIsDialogOpen(false)}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Dialog Body */}
            <div className="px-6 py-5 space-y-6">
              {/* Organization */}
              <div className="relative" ref={organizationDropdownRef}>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Organization <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setOrganizationDropdownOpen(!organizationDropdownOpen)}
                  className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-left flex items-center justify-between min-h-[42px]"
                >
                  <div className="flex flex-col">
                    <span className={selectedOrganization ? 'text-white' : 'text-zinc-500'}>
                      {selectedOrganization ? selectedOrganization.name : 'Select an organization'}
                    </span>
                    {selectedOrganization?.parent_name && (
                      <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mt-0.5">
                        Parent: {selectedOrganization.parent_name}
                      </span>
                    )}
                  </div>
                  <svg className="h-4 w-4 text-zinc-500 flex-shrink-0 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {organizationDropdownOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
                    {/* Search Input */}
                    <div className="p-2 border-b border-zinc-800">
                      <input
                        type="text"
                        value={organizationSearch}
                        onChange={(e) => setOrganizationSearch(e.target.value)}
                        placeholder="Search organizations..."
                        className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
                        autoFocus
                      />
                    </div>
                    {/* Options List */}
                    <div className="max-h-48 overflow-y-auto">
                      {filteredOrganizations.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-zinc-500 text-center">
                          {loadingOrganizations ? 'Loading...' : 'No organizations found'}
                        </div>
                      ) : (
                        filteredOrganizations.map((org) => (
                          <button
                            key={org.id}
                            type="button"
                            onClick={() => {
                              setSelectedOrganization(org);
                              setOrganizationDropdownOpen(false);
                              setOrganizationSearch('');
                            }}
                            className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                              selectedOrganization?.id === org.id
                                ? 'bg-orange-900/20 text-orange-400'
                                : 'text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            {org.name}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Matter Split, Organization Percentage, and Parent Split */}
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                      Matter Split (as a percentage of 100%) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative w-full">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={matterSplit}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setMatterSplit('');
                            return;
                          }
                          const num = parseFloat(val);
                          if (!isNaN(num) && num >= 0 && num <= 100) {
                            setMatterSplit(val);
                          }
                        }}
                        placeholder="e.g. 50.0"
                        required
                        className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
                    </div>
                  </div>

                  {matterSplit && !isNaN(parseFloat(matterSplit)) && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                        Organization %
                      </label>
                      <div className="relative w-full">
                        <div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
                          {(100 - parseFloat(matterSplit)).toFixed(1)}
                        </div>
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
                      </div>
                    </div>
                  )}
                </div>

                {selectedOrganization?.parent_id && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                        Parent Split (as a percentage of 100%)
                    </label>
                    <div className="relative w-full">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={parentSplit}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setParentSplit('');
                            return;
                          }
                          const num = parseFloat(val);
                          if (!isNaN(num) && num >= 0 && num <= 100) {
                            setParentSplit(val);
                          }
                        }}
                        placeholder="e.g. 25.0"
                        className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
                    </div>
                  </div>

                  {parentSplit && !isNaN(parseFloat(parentSplit)) && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                        Child Split
                      </label>
                      <div className="relative w-full">
                        <div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
                          {(100 - parseFloat(parentSplit)).toFixed(1)}
                        </div>
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
                      </div>
                    </div>
                  )}
                  </div>
                )}
              </div>

              {/* Pay Parent Toggle */}
              {selectedOrganization?.parent_id && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
                    Pay Parent
                  </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={payParent}
                    onClick={() => setPayParent(v => !v)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPayParent(v => !v); } }}
                    className={[
                      'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
                      payParent ? 'bg-orange-600' : 'bg-zinc-700'
                    ].join(' ')}
                    aria-label="Toggle pay parent"
                  >
                    <span
                      className={[
                        'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                        payParent ? 'translate-x-5' : 'translate-x-1'
                      ].join(' ')}
                    />
                  </button>
                  <span
                    className={[
                      'inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border',
                      payParent
                        ? 'bg-orange-900/30 text-orange-400 border-orange-900/50'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    ].join(' ')}
                  >
                    {payParent ? 'YES' : 'NO'}
                  </span>
                </div>
              </div>
              )}

              {/* Referrals */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
                  Referrals
                </label>
                
                <div className="space-y-3">
                  {referrals.map((referral, idx) => (
                    <div key={idx} className="flex items-start gap-4 p-4 bg-zinc-900/30 border border-zinc-800 rounded-sm">
                      <div className="flex-1 space-y-2">
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                          Payee <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                            <button
                                type="button"
                                id={`payee-button-${idx}`}
                                onClick={() => {
                                    if (activePayeeDropdownIndex === idx) {
                                        setActivePayeeDropdownIndex(null);
                                    } else {
                                        setActivePayeeDropdownIndex(idx);
                                        setPayeeSearch('');
                                        // fetchPayees(''); // Trigger fetch on open
                                    }
                                }}
                                className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer text-left flex items-center justify-between"
                            >
                                <span className={referral.payee ? 'text-white' : 'text-zinc-500'}>
                                    {referral.payee ? referral.payee.name : 'Select a payee'}
                                </span>
                                <svg className="h-4 w-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                            {activePayeeDropdownIndex === idx && (
                                <div id={`payee-dropdown-${idx}`} className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
                                     <div className="p-2 border-b border-zinc-800">
                                        <input
                                            type="text"
                                            value={payeeSearch}
                                            onChange={(e) => setPayeeSearch(e.target.value)}
                                            placeholder="Search payees..."
                                            className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
                                            autoFocus
                                            onClick={(e) => e.stopPropagation()} 
                                        />
                                    </div>
                                    <div className="max-h-48 overflow-y-auto">
                                        {loadingPayees ? (
                                            <div className="px-4 py-3 text-sm text-zinc-500 text-center">Loading...</div>
                                        ) : filteredPayees.length === 0 ? (
                                            <div className="px-4 py-3 text-sm text-zinc-500 text-center">No payees found</div>
                                        ) : (
                                            filteredPayees.map((payee) => (
                                                <button
                                                    key={payee.id}
                                                    type="button"
                                                    onClick={() => {
                                                        const newReferrals = [...referrals];
                                                        newReferrals[idx].payee = payee;
                                                        setReferrals(newReferrals);
                                                        setActivePayeeDropdownIndex(null);
                                                        setPayeeSearch('');
                                                    }}
                                                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                                                        referral.payee?.id === payee.id
                                                            ? 'bg-orange-900/20 text-orange-400'
                                                            : 'text-zinc-300 hover:bg-zinc-800'
                                                    }`}
                                                >
                                                    {payee.name}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                      </div>
                      
                      <div className="w-32 space-y-2">
                         <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                          Split % <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={referral.split}
                            onChange={(e) => {
                              const val = e.target.value;
                              const num = parseFloat(val);
                              if (val === '' || (!isNaN(num) && num >= 0 && num <= 100)) {
                                const newReferrals = [...referrals];
                                newReferrals[idx].split = val;
                                setReferrals(newReferrals);
                              }
                            }}
                            className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
                            placeholder="0.0"
                            required
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setReferrals(referrals.filter((_, i) => i !== idx))}
                        className="mt-8 px-4 py-2 text-red-500 hover:bg-red-900/20 rounded-sm text-[10px] font-bold uppercase tracking-widest transition-colors"
                      >
                        REMOVE
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setReferrals([...referrals, { payee: null, split: '' }])}
                    className="text-[10px] font-bold uppercase tracking-widest text-orange-600 hover:text-orange-500 transition-colors py-2"
                  >
                    + Add Referral
                  </button>
                </div>
              </div>
            </div>

            {/* Dialog Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
              <button
                onClick={() => setIsDialogOpen(false)}
                className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  // Validation
                  if (!selectedOrganization) {
                    showToast('Please select an organization', 'error');
                    return;
                  }
                  if (!matterSplit || isNaN(parseFloat(matterSplit))) {
                    showToast('Please enter a valid matter split', 'error');
                    return;
                  }

                  // Check if any referrals have incomplete data
                  for (const ref of referrals) {
                    if (!ref.payee || !ref.split || isNaN(parseFloat(ref.split))) {
                      showToast('Please complete all referral fields or remove incomplete entries', 'error');
                      return;
                    }
                  }

                  setIsSubmitting(true);

                  try {
                    const csrf = getCookie('csrf');

                    // Build payload
                    const payload: any = {
                      organization_id: selectedOrganization.id,
                      matter_split: parseFloat(matterSplit),
                      pay_parent: payParent,
                      parent_split: payParent && parentSplit ? parseFloat(parentSplit) : null,
                    };

                    // Add contract_referral only if there are referrals
                    if (referrals.length > 0) {
                      payload.contract_referral = referrals.map((ref) => ({
                        payee: ref.payee!.id,
                        split: parseFloat(ref.split),
                      }));
                    }

                    const response = await fetch('/api/admin/base-contracts', {
                      method: 'POST',
                      credentials: 'include',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
                      },
                      body: JSON.stringify(payload),
                    });

                    if (response.ok) {
                      showToast('Base contract created successfully', 'success');
                      setIsDialogOpen(false);
                      // Reset form
                      setSelectedOrganization(null);
                      setMatterSplit('');
                      setPayParent(false);
                      setParentSplit('0');
                      setReferrals([]);
                      // Reload the base contracts list
                      loadBaseContracts(currentPage);
                    } else {
                      const errorData = await response.json().catch(() => ({}));
                      showToast(errorData?.error || 'Failed to create base contract', 'error');
                    }
                  } catch (error) {
                    console.error('Error creating base contract:', error);
                    showToast('An error occurred while creating the base contract', 'error');
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold uppercase tracking-widest transition-colors rounded-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Base Contract Dialog */}
      {isEditDialogOpen && editingContract && (
        <div style={{ marginTop: "0px" }} className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-4xl rounded-none border border-zinc-800 bg-black shadow-2xl my-8">
            {/* Dialog Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
                  <Pencil className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold uppercase text-white tracking-wide">Edit Base Contract</h2>
              </div>
              <button
                onClick={() => {
                  setIsEditDialogOpen(false);
                  setEditingContract(null);
                  setSelectedOrganization(null);
                  setMatterSplit('');
                  setPayParent(false);
                  setParentSplit('0');
                  setReferrals([]);
                }}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Dialog Body */}
            <div className="px-6 py-5 space-y-6">
              {/* Organization (Read-only) */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Organization
                </label>
                <div className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm min-h-[42px] flex items-center">
                  {selectedOrganization ? selectedOrganization.name : editingContract.organizations?.name || editingContract.organization_id}
                </div>
              </div>

              {/* Matter Split, Organization Percentage, and Parent Split */}
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                      Matter Split (as a percentage of 100%) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative w-full">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={matterSplit}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setMatterSplit('');
                            return;
                          }
                          const num = parseFloat(val);
                          if (!isNaN(num) && num >= 0 && num <= 100) {
                            setMatterSplit(val);
                          }
                        }}
                        placeholder="e.g. 50.0"
                        required
                        className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
                    </div>
                  </div>

                  {matterSplit && !isNaN(parseFloat(matterSplit)) && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                        Organization %
                      </label>
                      <div className="relative w-full">
                        <div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
                          {(100 - parseFloat(matterSplit)).toFixed(1)}
                        </div>
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
                      </div>
                    </div>
                  )}
                </div>

                {(selectedOrganization?.parent_id || editingContract.pay_parent) && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                        Parent Split (as a percentage of 100%)
                    </label>
                    <div className="relative w-full">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={parentSplit}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setParentSplit('');
                            return;
                          }
                          const num = parseFloat(val);
                          if (!isNaN(num) && num >= 0 && num <= 100) {
                            setParentSplit(val);
                          }
                        }}
                        placeholder="e.g. 25.0"
                        className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
                    </div>
                  </div>

                  {parentSplit && !isNaN(parseFloat(parentSplit)) && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                        Child Split
                      </label>
                      <div className="relative w-full">
                        <div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
                          {(100 - parseFloat(parentSplit)).toFixed(1)}
                        </div>
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
                      </div>
                    </div>
                  )}
                  </div>
                )}
              </div>

              {/* Pay Parent Toggle */}
              {(selectedOrganization?.parent_id || editingContract.pay_parent) && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
                    Pay Parent
                  </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={payParent}
                    onClick={() => setPayParent(v => !v)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPayParent(v => !v); } }}
                    className={[
                      'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
                      payParent ? 'bg-orange-600' : 'bg-zinc-700'
                    ].join(' ')}
                    aria-label="Toggle pay parent"
                  >
                    <span
                      className={[
                        'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                        payParent ? 'translate-x-5' : 'translate-x-1'
                      ].join(' ')}
                    />
                  </button>
                  <span
                    className={[
                      'inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border',
                      payParent
                        ? 'bg-orange-900/30 text-orange-400 border-orange-900/50'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                    ].join(' ')}
                  >
                    {payParent ? 'YES' : 'NO'}
                  </span>
                </div>
              </div>
              )}

              {/* Referrals */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
                  Referrals
                </label>
                
                <div className="space-y-3">
                  {referrals.map((referral, idx) => (
                    <div key={idx} className="flex items-start gap-4 p-4 bg-zinc-900/30 border border-zinc-800 rounded-sm">
                      <div className="flex-1 space-y-2">
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                          Payee <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                            <button
                                type="button"
                                id={`payee-button-edit-${idx}`}
                                onClick={() => {
                                    if (activePayeeDropdownIndex === idx) {
                                        setActivePayeeDropdownIndex(null);
                                    } else {
                                        setActivePayeeDropdownIndex(idx);
                                        setPayeeSearch('');
                                    }
                                }}
                                className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer text-left flex items-center justify-between"
                            >
                                <span className={referral.payee ? 'text-white' : 'text-zinc-500'}>
                                    {referral.payee ? referral.payee.name : 'Select a payee'}
                                </span>
                                <svg className="h-4 w-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>
                            {activePayeeDropdownIndex === idx && (
                                <div id={`payee-dropdown-edit-${idx}`} className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
                                     <div className="p-2 border-b border-zinc-800">
                                        <input
                                            type="text"
                                            value={payeeSearch}
                                            onChange={(e) => setPayeeSearch(e.target.value)}
                                            placeholder="Search payees..."
                                            className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
                                            autoFocus
                                            onClick={(e) => e.stopPropagation()} 
                                        />
                                    </div>
                                    <div className="max-h-48 overflow-y-auto">
                                        {loadingPayees ? (
                                            <div className="px-4 py-3 text-sm text-zinc-500 text-center">Loading...</div>
                                        ) : filteredPayees.length === 0 ? (
                                            <div className="px-4 py-3 text-sm text-zinc-500 text-center">No payees found</div>
                                        ) : (
                                            filteredPayees.map((payee) => (
                                                <button
                                                    key={payee.id}
                                                    type="button"
                                                    onClick={() => {
                                                        const newReferrals = [...referrals];
                                                        newReferrals[idx].payee = payee;
                                                        setReferrals(newReferrals);
                                                        setActivePayeeDropdownIndex(null);
                                                        setPayeeSearch('');
                                                    }}
                                                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                                                        referral.payee?.id === payee.id
                                                            ? 'bg-orange-900/20 text-orange-400'
                                                            : 'text-zinc-300 hover:bg-zinc-800'
                                                    }`}
                                                >
                                                    {payee.name}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                      </div>
                      
                      <div className="w-32 space-y-2">
                         <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                          Split % <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={referral.split}
                            onChange={(e) => {
                              const val = e.target.value;
                              const num = parseFloat(val);
                              if (val === '' || (!isNaN(num) && num >= 0 && num <= 100)) {
                                const newReferrals = [...referrals];
                                newReferrals[idx].split = val;
                                setReferrals(newReferrals);
                              }
                            }}
                            className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
                            placeholder="0.0"
                            required
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setReferrals(referrals.filter((_, i) => i !== idx))}
                        className="mt-8 px-4 py-2 text-red-500 hover:bg-red-900/20 rounded-sm text-[10px] font-bold uppercase tracking-widest transition-colors"
                      >
                        REMOVE
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => setReferrals([...referrals, { payee: null, split: '' }])}
                    className="text-[10px] font-bold uppercase tracking-widest text-orange-600 hover:text-orange-500 transition-colors py-2"
                  >
                    + Add Referral
                  </button>
                </div>
              </div>
            </div>

            {/* Dialog Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
              <button
                onClick={() => {
                  setIsEditDialogOpen(false);
                  setEditingContract(null);
                  setSelectedOrganization(null);
                  setMatterSplit('');
                  setPayParent(false);
                  setParentSplit('0');
                  setReferrals([]);
                }}
                className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  // Validation
                  if (!matterSplit || isNaN(parseFloat(matterSplit))) {
                    showToast('Please enter a valid matter split', 'error');
                    return;
                  }

                  // Check if any referrals have incomplete data
                  for (const ref of referrals) {
                    if (!ref.payee || !ref.split || isNaN(parseFloat(ref.split))) {
                      showToast('Please complete all referral fields or remove incomplete entries', 'error');
                      return;
                    }
                  }

                  setIsSubmitting(true);

                  try {
                    const csrf = getCookie('csrf');

                    // Build payload
                    const payload: any = {
                      matter_split: parseFloat(matterSplit),
                      pay_parent: payParent,
                      parent_split: payParent && parentSplit ? parseFloat(parentSplit) : null,
                    };

                    // Add contract_referral (can be empty array)
                    payload.contract_referral = referrals.map((ref) => ({
                      payee: ref.payee!.id,
                      split: parseFloat(ref.split),
                    }));

                    const response = await fetch(`/api/admin/base-contracts/${editingContract.organization_id}`, {
                      method: 'PATCH',
                      credentials: 'include',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
                      },
                      body: JSON.stringify(payload),
                    });

                    if (response.ok) {
                      showToast('Base contract updated successfully', 'success');
                      setIsEditDialogOpen(false);
                      setEditingContract(null);
                      // Reset form
                      setSelectedOrganization(null);
                      setMatterSplit('');
                      setPayParent(false);
                      setParentSplit('0');
                      setReferrals([]);
                      // Reload the base contracts list
                      loadBaseContracts(currentPage);
                    } else {
                      const errorData = await response.json().catch(() => ({}));
                      showToast(errorData?.error || 'Failed to update base contract', 'error');
                    }
                  } catch (error) {
                    console.error('Error updating base contract:', error);
                    showToast('An error occurred while updating the base contract', 'error');
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold uppercase tracking-widest transition-colors rounded-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Updating...' : 'Update'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Payee Dialog */}
      {isPayeeDialogOpen && (
        <div style={{ marginTop: "0px" }} className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-none border border-zinc-800 bg-black shadow-2xl my-8">
            {/* Dialog Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
                  <ScrollText className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold uppercase text-white tracking-wide">Create Payee</h2>
              </div>
              <button
                onClick={() => {
                  setIsPayeeDialogOpen(false);
                  setPayeeName('');
                  setPayeeOrganization(null);
                  setPayeeWithinOrganization(null);
                  setPayeeOrgSearch('');
                  setPayeeWithinOrgSearch('');
                }}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Dialog Body */}
            <div className="px-6 py-5 space-y-6">
              {/* Name */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={payeeName}
                  onChange={(e) => setPayeeName(e.target.value)}
                  placeholder="Enter payee name"
                  className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
                />
              </div>

              {/* Organization */}
              <div className="relative" ref={payeeOrgDropdownRef}>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Organization <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPayeeOrgDropdownOpen(!payeeOrgDropdownOpen);
                    if (!payeeOrgDropdownOpen) {
                      fetchOrganizations(payeeOrgSearch);
                    }
                  }}
                  className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer text-left flex items-center justify-between min-h-[42px]"
                >
                  <span className={payeeOrganization ? 'text-white' : 'text-zinc-500'}>
                    {payeeOrganization ? payeeOrganization.name : 'Select an organization'}
                  </span>
                  <svg className="h-4 w-4 text-zinc-500 flex-shrink-0 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {payeeOrgDropdownOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
                    <div className="p-2 border-b border-zinc-800">
                      <input
                        type="text"
                        value={payeeOrgSearch}
                        onChange={(e) => {
                          setPayeeOrgSearch(e.target.value);
                          fetchOrganizations(e.target.value);
                        }}
                        placeholder="Search organizations..."
                        className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {filteredOrganizations.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-zinc-500 text-center">
                          {loadingOrganizations ? 'Loading...' : 'No organizations found'}
                        </div>
                      ) : (
                        filteredOrganizations.map((org) => (
                          <button
                            key={org.id}
                            type="button"
                            onClick={() => {
                              setPayeeOrganization(org);
                              setPayeeOrgDropdownOpen(false);
                              setPayeeOrgSearch('');
                            }}
                            className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                              payeeOrganization?.id === org.id
                                ? 'bg-orange-900/20 text-orange-400'
                                : 'text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            {org.name}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Within Organization */}
              <div className="relative" ref={payeeWithinOrgDropdownRef}>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
                  Within Organization <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPayeeWithinOrgDropdownOpen(!payeeWithinOrgDropdownOpen);
                    if (!payeeWithinOrgDropdownOpen) {
                      fetchOrganizations(payeeWithinOrgSearch);
                    }
                  }}
                  className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer text-left flex items-center justify-between min-h-[42px]"
                >
                  <span className={payeeWithinOrganization ? 'text-white' : 'text-zinc-500'}>
                    {payeeWithinOrganization ? payeeWithinOrganization.name : 'Select an organization'}
                  </span>
                  <svg className="h-4 w-4 text-zinc-500 flex-shrink-0 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {payeeWithinOrgDropdownOpen && (
                  <div className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
                    <div className="p-2 border-b border-zinc-800">
                      <input
                        type="text"
                        value={payeeWithinOrgSearch}
                        onChange={(e) => {
                          setPayeeWithinOrgSearch(e.target.value);
                          fetchOrganizations(e.target.value);
                        }}
                        placeholder="Search organizations..."
                        className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {filteredOrganizations.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-zinc-500 text-center">
                          {loadingOrganizations ? 'Loading...' : 'No organizations found'}
                        </div>
                      ) : (
                        filteredOrganizations.map((org) => (
                          <button
                            key={org.id}
                            type="button"
                            onClick={() => {
                              setPayeeWithinOrganization(org);
                              setPayeeWithinOrgDropdownOpen(false);
                              setPayeeWithinOrgSearch('');
                            }}
                            className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                              payeeWithinOrganization?.id === org.id
                                ? 'bg-orange-900/20 text-orange-400'
                                : 'text-zinc-300 hover:bg-zinc-800'
                            }`}
                          >
                            {org.name}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Dialog Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
              <button
                onClick={() => {
                  setIsPayeeDialogOpen(false);
                  setPayeeName('');
                  setPayeeOrganization(null);
                  setPayeeWithinOrganization(null);
                  setPayeeOrgSearch('');
                  setPayeeWithinOrgSearch('');
                }}
                className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  // Validation
                  if (!payeeName.trim()) {
                    showToast('Please enter a payee name', 'error');
                    return;
                  }
                  if (!payeeOrganization) {
                    showToast('Please select an organization', 'error');
                    return;
                  }
                  if (!payeeWithinOrganization) {
                    showToast('Please select a within organization', 'error');
                    return;
                  }

                  setIsSubmitting(true);

                  try {
                    const csrf = getCookie('csrf');

                    const payload = {
                      name: payeeName.trim(),
                      organization: payeeOrganization.id,
                      within_organization: payeeWithinOrganization.id,
                    };

                    const response = await fetch('/api/admin/payees', {
                      method: 'POST',
                      credentials: 'include',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
                      },
                      body: JSON.stringify(payload),
                    });

                    if (response.ok) {
                      showToast('Payee created successfully', 'success');
                      setIsPayeeDialogOpen(false);
                      // Reset form
                      setPayeeName('');
                      setPayeeOrganization(null);
                      setPayeeWithinOrganization(null);
                      setPayeeOrgSearch('');
                      setPayeeWithinOrgSearch('');
                      // TODO: Refresh payees list when implemented
                    } else {
                      const errorData = await response.json().catch(() => ({}));
                      showToast(errorData?.error || 'Failed to create payee', 'error');
                    }
                  } catch (error) {
                    console.error('Error creating payee:', error);
                    showToast('An error occurred while creating the payee', 'error');
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold uppercase tracking-widest transition-colors rounded-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Base Contract Confirmation Dialog */}
      {deleteContractDialogOpen && contractToDelete && (
        <div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-black rounded-none border border-zinc-800 shadow-2xl w-full max-w-md my-8">
            {/* Dialog Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-sm bg-red-900/20 text-red-600">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold uppercase text-white tracking-wide">Delete Base Contract</h2>
              </div>
              <button
                onClick={handleDeleteContractCancel}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Dialog Body */}
            <div className="px-6 py-5">
              <p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
                Are you sure you want to delete this base contract? This action cannot be undone.
              </p>
              <div className="space-y-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Organization</span>
                  <span className="text-sm font-bold text-white tracking-wide">
                    {contractToDelete.organizations?.name || contractToDelete.organization_id}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Matter Split</span>
                  <span className="text-sm font-mono text-zinc-300">{contractToDelete.matter_split}%</span>
                </div>
                {contractToDelete.pay_parent && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Parent Split</span>
                    <span className="text-sm font-mono text-zinc-300">{contractToDelete.parent_split}%</span>
                  </div>
                )}
                {contractToDelete.contract_referral && contractToDelete.contract_referral.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Referrals</span>
                    <span className="text-sm text-zinc-300">{contractToDelete.contract_referral.length} referral{contractToDelete.contract_referral.length !== 1 ? 's' : ''}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Dialog Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
              <button
                onClick={handleDeleteContractCancel}
                disabled={deletingIds.has(contractToDelete.id)}
                className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteContractConfirm}
                disabled={deletingIds.has(contractToDelete.id)}
                className="inline-flex items-center gap-2 px-6 py-2 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deletingIds.has(contractToDelete.id) ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    <span>Delete Contract</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Payee Confirmation Dialog */}
      {deletePayeeDialogOpen && payeeToDelete && (
        <div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-black rounded-none border border-zinc-800 shadow-2xl w-full max-w-md my-8">
            {/* Dialog Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center rounded-sm bg-red-900/20 text-red-600">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold uppercase text-white tracking-wide">Delete Payee</h2>
              </div>
              <button
                onClick={handleDeletePayeeCancel}
                className="text-zinc-500 hover:text-white transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Dialog Body */}
            <div className="px-6 py-5">
              <p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
                Are you sure you want to delete this payee? This action cannot be undone.
              </p>
              <div className="space-y-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Payee Name</span>
                  <span className="text-sm font-bold text-white tracking-wide">{payeeToDelete.name}</span>
                </div>
                {payeeToDelete.email && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Email</span>
                    <span className="text-sm font-mono text-zinc-300">{payeeToDelete.email}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Dialog Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
              <button
                onClick={handleDeletePayeeCancel}
                disabled={deletingPayeeIds.has(payeeToDelete.id)}
                className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeletePayeeConfirm}
                disabled={deletingPayeeIds.has(payeeToDelete.id)}
                className="inline-flex items-center gap-2 px-6 py-2 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deletingPayeeIds.has(payeeToDelete.id) ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    <span>Delete Payee</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
