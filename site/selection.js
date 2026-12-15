// A pending request owns its result until the display accepts it. Tapping the
// same entry twice shares the work, and a superseded load can never present.
export function selectArchive(load,present){
  let pending;
  function select(key){
    if(pending?.key===key)return pending.promise;
    select.cancel();
    const controller=new AbortController();
    const {signal}=controller;
    const ticket={key,controller};
    pending=ticket;
    ticket.promise=(async()=>{
      try{
        const result=await load(key,signal);
        if(signal.aborted)result?.dispose?.();
        else present(result,key);
      }catch(error){
        if(!signal.aborted){
          // A failed tile must also cancel its sibling before losing the ticket.
          controller.abort();
          throw error;
        }
      }finally{
        if(pending===ticket)pending=null;
      }
    })();
    return ticket.promise;
  }
  select.cancel=()=>{
    pending?.controller.abort();
    pending=null;
  };
  return select;
}
