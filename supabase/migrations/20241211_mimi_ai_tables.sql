-- Mimi AI Assistant tables
-- Run this migration in Supabase SQL Editor or via Supabase CLI

-- Mimi user preferences and customization
create table if not exists public.mimi_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Character customization
  outfit_id text default 'default',
  accessories jsonb default '[]'::jsonb,
  -- Behavior settings
  auto_greet boolean default true,
  movement_enabled boolean default true,
  sound_enabled boolean default false,
  language text default 'mn',
  -- Interaction state
  last_interaction_at timestamptz default now(),
  total_interactions integer default 0,
  -- Hunger/energy system
  hunger integer default 50,
  happiness integer default 70,
  last_fed_at timestamptz,
  -- Preferences
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id)
);

-- Enable RLS
alter table public.mimi_preferences enable row level security;

-- RLS policies
create policy "Users can view own mimi preferences"
  on public.mimi_preferences for select
  using (auth.uid() = user_id);

create policy "Users can insert own mimi preferences"
  on public.mimi_preferences for insert
  with check (auth.uid() = user_id);

create policy "Users can update own mimi preferences"
  on public.mimi_preferences for update
  using (auth.uid() = user_id);

-- Mimi conversations (separate from general AI chat)
create table if not exists public.mimi_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Mimi чат',
  -- Mimi-specific context
  emotion_state text default 'neutral',
  context_snapshot jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable RLS
alter table public.mimi_conversations enable row level security;

create policy "Users can view own mimi conversations"
  on public.mimi_conversations for select
  using (auth.uid() = user_id);

create policy "Users can insert own mimi conversations"
  on public.mimi_conversations for insert
  with check (auth.uid() = user_id);

create policy "Users can update own mimi conversations"
  on public.mimi_conversations for update
  using (auth.uid() = user_id);

create policy "Users can delete own mimi conversations"
  on public.mimi_conversations for delete
  using (auth.uid() = user_id);

-- Mimi messages
create table if not exists public.mimi_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.mimi_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  -- Mimi-specific metadata
  emotion text, -- happy, sad, excited, concerned, etc.
  reaction_animation text, -- celebration, thinking, feeding, etc.
  -- Structured financial data extracted from message
  extracted_transactions jsonb default '[]'::jsonb,
  -- Client-side ID for optimistic updates
  client_id text,
  created_at timestamptz default now()
);

-- Enable RLS
alter table public.mimi_messages enable row level security;

create policy "Users can view own mimi messages"
  on public.mimi_messages for select
  using (auth.uid() = user_id);

create policy "Users can insert own mimi messages"
  on public.mimi_messages for insert
  with check (auth.uid() = user_id);

-- Indexes for performance
create index if not exists idx_mimi_conversations_user_id on public.mimi_conversations(user_id);
create index if not exists idx_mimi_conversations_updated_at on public.mimi_conversations(updated_at desc);
create index if not exists idx_mimi_messages_conversation_id on public.mimi_messages(conversation_id);
create index if not exists idx_mimi_messages_user_id on public.mimi_messages(user_id);
create index if not exists idx_mimi_messages_created_at on public.mimi_messages(created_at);

-- Function to get or create Mimi preferences
create or replace function public.get_or_create_mimi_preferences()
returns public.mimi_preferences
language plpgsql
security definer
as $$
declare
  prefs public.mimi_preferences;
begin
  -- Try to get existing
  select * into prefs from public.mimi_preferences where user_id = auth.uid();
  
  if prefs is null then
    -- Create default
    insert into public.mimi_preferences (user_id) values (auth.uid())
    returning * into prefs;
  end if;
  
  return prefs;
end;
$$;

-- Function to update Mimi interaction state
create or replace function public.update_mimi_interaction(
  p_hunger int default null,
  p_happiness int default null,
  p_last_fed_at timestamptz default null
)
returns public.mimi_preferences
language plpgsql
security definer
as $$
declare
  prefs public.mimi_preferences;
begin
  -- Get or create preferences
  select * into prefs from public.mimi_preferences where user_id = auth.uid();
  
  if prefs is null then
    insert into public.mimi_preferences (user_id) values (auth.uid())
    returning * into prefs;
  end if;
  
  -- Update fields
  update public.mimi_preferences
  set
    hunger = coalesce(p_hunger, prefs.hunger),
    happiness = coalesce(p_happiness, prefs.happiness),
    last_fed_at = coalesce(p_last_fed_at, prefs.last_fed_at),
    last_interaction_at = now(),
    total_interactions = prefs.total_interactions + 1,
    updated_at = now()
  where user_id = auth.uid()
  returning * into prefs;
  
  return prefs;
end;
$$;

-- Function to record financial transaction from Mimi
create or replace function public.mimi_record_transaction(
  p_type text, -- 'income' | 'expense'
  p_amount numeric,
  p_category text,
  p_description text,
  p_date date default current_date,
  p_currency text default 'MNT'
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_record jsonb;
begin
  -- This would integrate with the existing financial records system
  -- For now, return a success response
  v_record = jsonb_build_object(
    'success', true,
    'transaction', jsonb_build_object(
      'type', p_type,
      'amount', p_amount,
      'category', p_category,
      'description', p_description,
      'date', p_date,
      'currency', p_currency
    )
  );
  
  return v_record;
end;
$$;

grant execute on function public.get_or_create_mimi_preferences() to authenticated;
grant execute on function public.update_mimi_interaction(int, int, timestamptz) to authenticated;
grant execute on function public.mimi_record_transaction(text, numeric, text, text, date, text) to authenticated;