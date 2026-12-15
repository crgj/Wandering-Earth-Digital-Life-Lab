// Only an explicit choice can switch between the two exhibits.
export function idleField(){
  let amount=1,logo=true;
  return {
    showPortrait(){logo=false},
    showLogo(){logo=true},
    step(dt,reduced=false){
      if(reduced)amount=+logo;
      else amount=logo?Math.min(1,amount+dt/1.28):Math.max(0,amount-dt/.97);
      return amount*amount*(3-2*amount);
    }
  };
}
