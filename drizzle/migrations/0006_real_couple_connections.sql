CREATE TABLE public.couple_accounts (
 user_id uuid PRIMARY KEY,
 code text NOT NULL UNIQUE DEFAULT upper(replace(gen_random_uuid()::text,'-','')),
 name text NOT NULL DEFAULT 'Хайрт' CHECK(length(name) BETWEEN 1 AND 40),
 money text CHECK(length(money)<=80), share_money boolean NOT NULL DEFAULT false
);
CREATE TABLE public.couple_links (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 requester uuid NOT NULL, recipient uuid NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','closed')),
 created_at timestamptz NOT NULL DEFAULT now(), CHECK(requester<>recipient)
);
CREATE INDEX couple_links_requester_idx ON public.couple_links(requester,status);
CREATE INDEX couple_links_recipient_idx ON public.couple_links(recipient,status);
CREATE TABLE public.couple_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), link_id uuid NOT NULL REFERENCES public.couple_links(id), author uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('goal','date','note')), title text NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
 amount numeric NOT NULL DEFAULT 0 CHECK(amount BETWEEN 0 AND 1000000000000), saved numeric NOT NULL DEFAULT 0 CHECK(saved BETWEEN 0 AND 1000000000000),
 day text NOT NULL DEFAULT '' CHECK(length(day)<=10), place text NOT NULL DEFAULT '' CHECK(length(place)<=80), done boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX couple_entries_link_idx ON public.couple_entries(link_id,created_at);
GRANT SELECT ON public.couple_accounts,public.couple_links,public.couple_entries TO authenticated;
GRANT ALL ON public.couple_accounts,public.couple_links,public.couple_entries TO service_role;
ALTER TABLE public.couple_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own code" ON public.couple_accounts FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY "own invitations" ON public.couple_links FOR SELECT TO authenticated USING(auth.uid() IN (requester,recipient));
CREATE POLICY "accepted pair entries" ON public.couple_entries FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.couple_links l WHERE l.id=link_id AND l.status='accepted' AND auth.uid() IN(l.requester,l.recipient)));
CREATE FUNCTION public.couple_action(_action text, _input jsonb DEFAULT '{}'::jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); v uuid; l public.couple_links; me public.couple_accounts; partner public.couple_accounts; eid uuid; outp jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Нэвтрэх шаардлагатай'; END IF;
 INSERT INTO public.couple_accounts(user_id) VALUES(u) ON CONFLICT DO NOTHING;
 SELECT * INTO me FROM public.couple_accounts WHERE user_id=u;
 IF _action='invite' THEN
  SELECT user_id INTO v FROM public.couple_accounts WHERE code=upper(replace(_input->>'code','-',''));
  IF v IS NULL OR v=u THEN RAISE EXCEPTION 'Код олдсонгүй эсвэл өөрийн код байна'; END IF;
  PERFORM 1 FROM public.couple_accounts WHERE user_id IN(u,v) ORDER BY user_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.couple_links WHERE status IN('pending','accepted') AND (requester IN(u,v) OR recipient IN(u,v))) THEN RAISE EXCEPTION 'Холболт эсвэл хүлээгдэж буй хүсэлт байна'; END IF;
  INSERT INTO public.couple_links(requester,recipient) VALUES(u,v);
 ELSIF _action IN('accept','close') THEN
  SELECT * INTO l FROM public.couple_links WHERE id=(_input->>'id')::uuid AND u IN(requester,recipient) FOR UPDATE;
  IF l.id IS NULL THEN RAISE EXCEPTION 'Хүсэлт олдсонгүй'; END IF;
  IF _action='accept' THEN
   IF l.recipient<>u OR l.status<>'pending' THEN RAISE EXCEPTION 'Зөвхөн хүлээн авагч зөвшөөрнө'; END IF;
   UPDATE public.couple_links SET status='accepted' WHERE id=l.id;
  ELSE UPDATE public.couple_links SET status='closed' WHERE id=l.id; END IF;
 ELSIF _action='profile' THEN
  UPDATE public.couple_accounts SET name=left(coalesce(nullif(_input->>'name',''),'Хайрт'),40),share_money=coalesce((_input->>'share')::boolean,false),money=CASE WHEN (_input->>'share')::boolean THEN left(_input->>'money',80) ELSE NULL END WHERE user_id=u;
 ELSIF _action IN('add','toggle','save','remove') THEN
  SELECT * INTO l FROM public.couple_links WHERE status='accepted' AND u IN(requester,recipient) LIMIT 1;
  IF l.id IS NULL THEN RAISE EXCEPTION 'Эхлээд хоёр тал холбогдох шаардлагатай'; END IF;
  IF _action='add' THEN
   INSERT INTO public.couple_entries(link_id,author,kind,title,amount,day,place) VALUES(l.id,u,_input->>'kind',_input->>'title',coalesce((_input->>'amount')::numeric,0),coalesce(_input->>'day',''),coalesce(_input->>'place',''));
  ELSE
   eid:=(_input->>'id')::uuid;
   IF _action='toggle' THEN UPDATE public.couple_entries SET done=NOT done WHERE id=eid AND link_id=l.id;
   ELSIF _action='save' THEN
    IF coalesce((_input->>'amount')::numeric,0)<=0 THEN RAISE EXCEPTION 'Дүн эерэг байх ёстой'; END IF;
    UPDATE public.couple_entries SET saved=saved+(_input->>'amount')::numeric WHERE id=eid AND link_id=l.id AND kind='goal';
   ELSE DELETE FROM public.couple_entries WHERE id=eid AND link_id=l.id; END IF;
  END IF;
 ELSIF _action<>'get' THEN RAISE EXCEPTION 'Үйлдэл буруу'; END IF;
 SELECT * INTO me FROM public.couple_accounts WHERE user_id=u;
 SELECT * INTO l FROM public.couple_links WHERE status IN('pending','accepted') AND u IN(requester,recipient) LIMIT 1;
 IF l.id IS NOT NULL THEN SELECT * INTO partner FROM public.couple_accounts WHERE user_id=CASE WHEN l.requester=u THEN l.recipient ELSE l.requester END; END IF;
 outp:=jsonb_build_object('code',me.code,'name',me.name,'share',me.share_money,'money',me.money,'link',CASE WHEN l.id IS NULL THEN NULL ELSE jsonb_build_object('id',l.id,'status',l.status,'incoming',l.recipient=u,'since',l.created_at,'partner',partner.name,'money',CASE WHEN l.status='accepted' AND partner.share_money THEN partner.money ELSE NULL END) END,'entries',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.created_at) FROM public.couple_entries e WHERE e.link_id=l.id AND l.status='accepted'),'[]'::jsonb));
 RETURN outp;
END $$;
REVOKE ALL ON FUNCTION public.couple_action(text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.couple_action(text,jsonb) TO authenticated;
