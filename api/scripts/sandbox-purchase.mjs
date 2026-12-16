// Restringir toda simulação aos pagamentos criados pela sessão sintética atual.
export async function run({asaas,base,access,wait,requireOK,request,random}){
  const email='ci-'+random().slice(0,20)+'@example.invalid';
  const senha=random();
  let session;
  const call=(route,body)=>request(base+route,{'X-Staging-Key':access,...(session?{Authorization:'Bearer '+session}:{})},
    body?'POST':'GET',body,'Staging '+route);
  const reg=await call('cadastro',{nome:'Teste NowFind Sandbox',email,senha,confirmar:senha,aceite:true});
  requireOK(reg.ok && reg.token && reg.usuario?.id,'Cadastro');
  session=reg.token;
  const until=async(fn,label)=>{
    for(let i=0;i<20;i++){if(await fn()){console.log(label);return;}await wait(3000);}
    requireOK(false,'Tempo esgotado '+label);
  };
  const cpf='52998224725';
  async function validate(link,price,recurring){
    requireOK(typeof link==='string' && link.startsWith('https://sandbox.asaas.com/i/'),'Link Sandbox');
    const id=link.split('/i/')[1];
    requireOK(/^[a-zA-Z0-9_-]+$/.test(id),'Formato de link');
    const path='/payments/'+(id.startsWith('pay_')?id:'pay_'+id);
    const payment=await asaas(path);
    requireOK(payment.invoiceUrl===link && payment.value===price && payment.status==='PENDING' &&
      payment.id===path.slice(10) && !!payment.subscription===recurring && /^cus_[a-zA-Z0-9_-]+$/.test(payment.customer),'Cobrança divergente');
    const customer=await asaas('/customers/'+payment.customer);
    requireOK(customer.email===email && customer.externalReference===String(reg.usuario.id),'Cliente divergente');
    // Cartão de aprovação fictício documentado pelo Asaas. Exclusivo do Sandbox.
    // https://docs.asaas.com/docs/testando-pagamento-com-cartão-de-crédito
    const name='Teste NowFind Sandbox';
    const payload={
      creditCard:{holderName:name,number:recurring?'4539656048392220':'5263837253278275',expiryMonth:'12',expiryYear:String(new Date().getUTCFullYear()+3),ccv:'123'},
      creditCardHolderInfo:{name,email,cpfCnpj:cpf,postalCode:'01001000',addressNumber:'1',phone:'1130000000'}
    };
    // Aguarda a disponibilização da fatura antes de simular o checkout.
    await wait(8000);
    let failure;
    try{
      await asaas(path+'/payWithCreditCard','POST',payload);
    }catch(error){
      failure=error;
      console.log('Consulta após resposta inconclusiva do cartão simulado',price);
    }
    // Nunca reapresentar uma transação ambígua.
    await wait(4000);
    const confirmed=await asaas(path);
    const paid=['CONFIRMED','RECEIVED'].includes(confirmed.status);
    if(failure && !paid) throw failure;
    requireOK(paid && confirmed.id===payment.id && confirmed.customer===payment.customer &&
      confirmed.subscription===payment.subscription && confirmed.billingType==='CREDIT_CARD' &&
      confirmed.value===price,'Confirmação por cartão divergente');
    console.log('Confirmação simulada aceita',price);
    return path;
  }
  try{
    const app=process.env.SANDBOX_APP;
    if (app !== 'library') {
      const plano=app==='pro-mensal'||app==='pro-anual'?'pro':'equipe';
      const ciclo=app==='pro-anual'?'anual':'mensal';
      const price=plano==='equipe'?15:ciclo==='anual'?350:40;
      const before=await call('assinatura');
      requireOK(before.plano==='gratis' && !before.assinatura && before.pagamento_ligado,'Assinatura anterior');
      requireOK(before.precos?.[plano]?.[ciclo]===price,'Preço divergente');
      const sub=await call('assinar',{plano,ciclo,cpf});
      try{
        await validate(sub.url,price,true);
        await until(async()=>{
          const state=await call('assinatura');
          return state.plano===plano && state.assinatura?.ciclo===ciclo &&
            state.assinatura.status==='ativa' && Date.parse(state.valido_ate)>Date.now();
        },'Plano '+plano+' '+ciclo+' via webhook');
      }finally{
        await call('cancelar-assinatura',{});
        console.log('Verificado cancelamento da assinatura sintética');
      }
      const after=await call('assinatura');
      requireOK(after.assinatura?.status==='cancelada' && after.plano===plano,'Cancelamento');
      console.log('Renovação cancelada, acesso pago preservado.');
    }
    if (app==='library'||app==='ambos'||!app) {
      const plan=await call('library');
      requireOK(plan.ligado && plan.limite===50 && !plan.pendente && plan.ofertas.ilimitado.valor===9000,'Plano Library');
      const purchase=await call('library',{pacote:'ilimitado',cpf});
      const path=await validate(purchase.link,90,false);
      await until(async()=> (await call('library')).limite===null,'Library ilimitada via webhook');
      await asaas(path+'/refund','POST',{});
      await until(async()=> (await asaas(path)).status==='REFUNDED','Estorno confirmado pelo Sandbox');
      await until(async()=> (await call('library')).limite===50,'Estorno Library com retorno ao limite gratuito');
    }
  }finally{await call('sair',{}).catch(()=>{console.log('Verificado erro de saída da conta de teste');process.exitCode=1;});}
}
