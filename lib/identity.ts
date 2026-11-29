export const normalize=(s:unknown)=>String(s??"").trim().toUpperCase().replace(/[^A-Z0-9]/g,"");
export const identityFields={legal_name:"Registered legal name",address:"Registered address",pan:"PAN",gstin:"GSTIN",iec_code:"IEC",udyam_number:"Udyam number"};
export function identityChecks(reference:Record<string,unknown>,entered:Record<string,string>){
 return Object.fromEntries(Object.keys(identityFields).map(k=>[k,!normalize(reference[k])?"no reference":normalize(reference[k])===normalize(entered[k])?"matched":"mismatch"]));
}
