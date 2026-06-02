import { BaseRepository } from '$lib/db/repositories/base.js';
import type { AppDatabase } from '$lib/db/index.js';
import type { FinAccount, FinCategory, FinTag, FinTransaction, FinBudget, FinInvestment, FinStatementTemplate } from '$lib/db/types.js';

export class AccountRepository extends BaseRepository<FinAccount, Partial<FinAccount>> {
  constructor(appDb: AppDatabase) {
    super(appDb.fin_accounts);
  }

  async create(input: Partial<FinAccount>): Promise<FinAccount> {
    const item = {
      ...input,
      id: input.id || this.generateId(),
      created_at: input.created_at || this.now(),
      updated_at: input.updated_at || this.now()
    } as FinAccount;
    await this.table.add(item);
    return item;
  }

  async update(id: string, input: Partial<FinAccount>): Promise<FinAccount | null> {
    const changes = { ...input, updated_at: this.now() };
    await this.table.update(id, changes);
    return this.findById(id);
  }
}

export class FinCategoryRepository extends BaseRepository<FinCategory, Partial<FinCategory>> {
  constructor(appDb: AppDatabase) {
    super(appDb.fin_categories);
  }

  async create(input: Partial<FinCategory>): Promise<FinCategory> {
    const item = {
      ...input,
      id: input.id || this.generateId()
    } as FinCategory;
    await this.table.add(item);
    return item;
  }

  async update(id: string, input: Partial<FinCategory>): Promise<FinCategory | null> {
    await this.table.update(id, input);
    return this.findById(id);
  }
}

export class FinTagRepository extends BaseRepository<FinTag, Partial<FinTag>> {
  constructor(appDb: AppDatabase) {
    super(appDb.fin_tags);
  }

  async create(input: Partial<FinTag>): Promise<FinTag> {
    const item = {
      ...input,
      id: input.id || this.generateId()
    } as FinTag;
    await this.table.add(item);
    return item;
  }

  async update(id: string, input: Partial<FinTag>): Promise<FinTag | null> {
    await this.table.update(id, input);
    return this.findById(id);
  }
}

export interface FinTransactionWithRelations extends FinTransaction {
  account_name: string | null;
  category_name: string | null;
  category_color: string | null;
  category_icon: string | null;
}

export class TransactionRepository extends BaseRepository<FinTransaction, Partial<FinTransaction>> {
  constructor(private appDb: AppDatabase) {
    super(appDb.fin_transactions);
  }

  async create(input: Partial<FinTransaction>): Promise<FinTransaction> {
    const item = {
      ...input,
      id: input.id || this.generateId(),
      created_at: input.created_at || this.now(),
      updated_at: input.updated_at || this.now(),
      tags: input.tags || []
    } as FinTransaction;
    await this.table.add(item);
    return item;
  }

  async update(id: string, input: Partial<FinTransaction>): Promise<FinTransaction | null> {
    const changes = { ...input, updated_at: this.now() };
    await this.table.update(id, changes);
    return this.findById(id);
  }

  async getTransactionsWithRelations(): Promise<FinTransactionWithRelations[]> {
    const transactions = await this.findAll();
    const accounts = await this.appDb.fin_accounts.toArray();
    const categories = await this.appDb.fin_categories.toArray();

    const accountMap = new Map(accounts.map((a) => [a.id, a]));
    const categoryMap = new Map(categories.map((c) => [c.id, c]));

    return transactions.map((t) => {
      const acc = accountMap.get(t.account_id);
      const cat = categoryMap.get(t.category_id);

      return {
        ...t,
        account_name: acc ? acc.name : null,
        category_name: cat ? cat.name : null,
        category_color: cat ? cat.color : null,
        category_icon: cat ? cat.icon : null,
      };
    });
  }
}

export class BudgetRepository extends BaseRepository<FinBudget, Partial<FinBudget>> {
  constructor(appDb: AppDatabase) {
    super(appDb.fin_budgets);
  }

  async create(input: Partial<FinBudget>): Promise<FinBudget> {
    const item = {
      ...input,
      id: input.id || this.generateId(),
      created_at: input.created_at || this.now(),
      updated_at: input.updated_at || this.now()
    } as FinBudget;
    await this.table.add(item);
    return item;
  }

  async update(id: string, input: Partial<FinBudget>): Promise<FinBudget | null> {
    const changes = { ...input, updated_at: this.now() };
    await this.table.update(id, changes);
    return this.findById(id);
  }
}

export class InvestmentRepository extends BaseRepository<FinInvestment, Partial<FinInvestment>> {
  constructor(appDb: AppDatabase) {
    super(appDb.fin_investments);
  }

  async create(input: Partial<FinInvestment>): Promise<FinInvestment> {
    const item = {
      ...input,
      id: input.id || this.generateId(),
      created_at: input.created_at || this.now(),
      updated_at: input.updated_at || this.now()
    } as FinInvestment;
    await this.table.add(item);
    return item;
  }

  async update(id: string, input: Partial<FinInvestment>): Promise<FinInvestment | null> {
    const changes = { ...input, updated_at: this.now() };
    await this.table.update(id, changes);
    return this.findById(id);
  }
}

export class StatementTemplateRepository extends BaseRepository<FinStatementTemplate, Partial<FinStatementTemplate>> {
  constructor(appDb: AppDatabase) {
    super(appDb.fin_statement_templates);
  }

  async create(input: Partial<FinStatementTemplate>): Promise<FinStatementTemplate> {
    const item = {
      ...input,
      id: input.id || this.generateId(),
      created_at: input.created_at || this.now(),
      updated_at: input.updated_at || this.now()
    } as FinStatementTemplate;
    await this.table.add(item);
    return item;
  }

  async update(id: string, input: Partial<FinStatementTemplate>): Promise<FinStatementTemplate | null> {
    const changes = { ...input, updated_at: this.now() };
    await this.table.update(id, changes);
    return this.findById(id);
  }
}
