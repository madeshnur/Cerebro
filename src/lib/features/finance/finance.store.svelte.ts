import { browser } from '$app/environment';
import { getDb } from '$lib/db/index.js';
import {
  AccountRepository,
  FinCategoryRepository,
  FinTagRepository,
  TransactionRepository,
  BudgetRepository,
  InvestmentRepository,
  StatementTemplateRepository,
  type FinTransactionWithRelations
} from './finance.repository.js';
import type { FinAccount, FinCategory, FinTag, FinBudget, FinInvestment, FinStatementTemplate } from '$lib/db/types.js';

export class FinanceStore {
  accountRepo!: AccountRepository;
  categoryRepo!: FinCategoryRepository;
  tagRepo!: FinTagRepository;
  transactionRepo!: TransactionRepository;
  budgetRepo!: BudgetRepository;
  investmentRepo!: InvestmentRepository;
  statementTemplateRepo!: StatementTemplateRepository;

  accounts = $state<FinAccount[]>([]);
  categories = $state<FinCategory[]>([]);
  tags = $state<FinTag[]>([]);
  transactions = $state<FinTransactionWithRelations[]>([]);
  budgets = $state<FinBudget[]>([]);
  investments = $state<FinInvestment[]>([]);
  templates = $state<FinStatementTemplate[]>([]);

  private initialized = false;

  totalNetWorth = $derived.by(() => {
    // Sum all transactions: opening_balance and income add, expense subtracts
    const txTotal = this.transactions.reduce((sum, t) => {
      if (t.type === 'expense') return sum - t.amount;
      return sum + t.amount; // income + opening_balance
    }, 0);

    // Add current market value of all investments
    const investmentTotal = this.investments.reduce((sum, inv) => {
      return sum + inv.quantity * inv.current_price;
    }, 0);

    return txTotal + investmentTotal;
  });

  currentMonthExpenses = $derived.by(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return this.transactions
      .filter((t) => {
        const d = new Date(t.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear && t.type === 'expense';
      })
      .reduce((sum, t) => sum + t.amount, 0);
  });
  
  currentMonthIncome = $derived.by(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    return this.transactions
      .filter((t) => {
        const d = new Date(t.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear && t.type === 'income';
      })
      .reduce((sum, t) => sum + t.amount, 0);
  });

  async init() {
    if (!browser || this.initialized) return;

    const db = getDb();
    this.accountRepo = new AccountRepository(db);
    this.categoryRepo = new FinCategoryRepository(db);
    this.tagRepo = new FinTagRepository(db);
    this.transactionRepo = new TransactionRepository(db);
    this.budgetRepo = new BudgetRepository(db);
    this.investmentRepo = new InvestmentRepository(db);
    this.statementTemplateRepo = new StatementTemplateRepository(db);

    await this.loadAll();

    const defaultTemplate = await this.statementTemplateRepo.findById("phonepe-default");
    
    // Migrate to the new robust parser pattern if not already set
    if (defaultTemplate && defaultTemplate.regex_pattern !== "PHONEPE_SPECIAL") {
      await this.statementTemplateRepo.update("phonepe-default", {
        regex_pattern: "PHONEPE_SPECIAL"
      });
    }

    if (!defaultTemplate) {
      await this.statementTemplateRepo.create({
        id: "phonepe-default",
        name: "PhonePe Statement",
        regex_pattern: "PHONEPE_SPECIAL",
        date_format: "MMM dd, yyyy",
        type: "bank"
      });
    }

    await this.loadAll();

    this.initialized = true;
  }

  async loadAll() {
    this.accounts = await this.accountRepo.findAll();
    this.categories = await this.categoryRepo.findAll();
    this.tags = await this.tagRepo.findAll();
    this.transactions = await this.transactionRepo.getTransactionsWithRelations();
    this.budgets = await this.budgetRepo.findAll();
    this.investments = await this.investmentRepo.findAll();
    this.templates = await this.statementTemplateRepo.findAll();
  }

  // --- Transactions ---

  async addTransaction(payload: Omit<FinTransactionWithRelations, 'id' | 'created_at' | 'updated_at' | 'account_name' | 'category_name' | 'category_color' | 'category_icon'>) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    
    await this.transactionRepo.create({
      ...payload,
      id,
      created_at: now,
      updated_at: now,
    });
    
    // Update account balance
    const account = this.accounts.find(a => a.id === payload.account_id);
    if (account) {
      let newBalance = account.balance;
      if (payload.type === 'expense') newBalance -= payload.amount;
      else if (payload.type === 'income' || payload.type === 'opening_balance') newBalance += payload.amount;
      
      await this.accountRepo.update(account.id, { balance: newBalance });
    }

    await this.loadAll();
  }

  // --- Statement Parsing Helpers ---

  predictCategoryAndTags(description: string, type: 'income' | 'expense'): { categoryId?: string, tags?: string[] } {
    const descLower = description.toLowerCase();
    
    // Find past transactions of the same type that have a category assigned
    const candidates = this.transactions.filter(t => t.type === type && t.category_id);
    
    // Sort by most recent first
    candidates.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    for (const t of candidates) {
      if (t.notes?.toLowerCase().includes(descLower) || descLower.includes(t.notes?.toLowerCase() || 'xxxxx')) {
        return { categoryId: t.category_id, tags: t.tags };
      }
    }
    
    return {};
  }

  findDuplicate(date: string, amount: number, type: 'income' | 'expense'): boolean {
    // Simple duplicate check: exactly same date (ignoring time) and amount and type
    const datePrefix = date.substring(0, 10);
    return this.transactions.some(t => 
      t.date.startsWith(datePrefix) && 
      t.amount === amount && 
      t.type === type
    );
  }
}

export const financeStore = new FinanceStore();
