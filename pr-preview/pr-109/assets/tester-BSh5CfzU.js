var dl=Object.defineProperty;var hl=(t,e,n)=>e in t?dl(t,e,{enumerable:!0,configurable:!0,writable:!0,value:n}):t[e]=n;var xe=(t,e,n)=>hl(t,typeof e!="symbol"?e+"":e,n);(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const a of document.querySelectorAll('link[rel="modulepreload"]'))s(a);new MutationObserver(a=>{for(const o of a)if(o.type==="childList")for(const i of o.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&s(i)}).observe(document,{childList:!0,subtree:!0});function n(a){const o={};return a.integrity&&(o.integrity=a.integrity),a.referrerPolicy&&(o.referrerPolicy=a.referrerPolicy),a.crossOrigin==="use-credentials"?o.credentials="include":a.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function s(a){if(a.ep)return;a.ep=!0;const o=n(a);fetch(a.href,o)}})();function Ze(t){if(t===null||typeof t!="object")return JSON.stringify(t);if(Array.isArray(t))return"["+t.map(Ze).join(",")+"]";const e=t;return"{"+Object.keys(e).sort().map(n=>JSON.stringify(n)+":"+Ze(e[n])).join(",")+"}"}function ul(t){const e=Ze(t);let n=2166136261;for(let s=0;s<e.length;s++)n=Math.imul(n^e.charCodeAt(s),16777619)>>>0;return n.toString(16).padStart(8,"0")}var P;(function(t){t.assertEqual=a=>{};function e(a){}t.assertIs=e;function n(a){throw new Error}t.assertNever=n,t.arrayToEnum=a=>{const o={};for(const i of a)o[i]=i;return o},t.getValidEnumValues=a=>{const o=t.objectKeys(a).filter(l=>typeof a[a[l]]!="number"),i={};for(const l of o)i[l]=a[l];return t.objectValues(i)},t.objectValues=a=>t.objectKeys(a).map(function(o){return a[o]}),t.objectKeys=typeof Object.keys=="function"?a=>Object.keys(a):a=>{const o=[];for(const i in a)Object.prototype.hasOwnProperty.call(a,i)&&o.push(i);return o},t.find=(a,o)=>{for(const i of a)if(o(i))return i},t.isInteger=typeof Number.isInteger=="function"?a=>Number.isInteger(a):a=>typeof a=="number"&&Number.isFinite(a)&&Math.floor(a)===a;function s(a,o=" | "){return a.map(i=>typeof i=="string"?`'${i}'`:i).join(o)}t.joinValues=s,t.jsonStringifyReplacer=(a,o)=>typeof o=="bigint"?o.toString():o})(P||(P={}));var ht;(function(t){t.mergeShapes=(e,n)=>({...e,...n})})(ht||(ht={}));const w=P.arrayToEnum(["string","nan","number","integer","float","boolean","date","bigint","symbol","function","undefined","null","array","object","unknown","promise","void","never","map","set"]),J=t=>{switch(typeof t){case"undefined":return w.undefined;case"string":return w.string;case"number":return Number.isNaN(t)?w.nan:w.number;case"boolean":return w.boolean;case"function":return w.function;case"bigint":return w.bigint;case"symbol":return w.symbol;case"object":return Array.isArray(t)?w.array:t===null?w.null:t.then&&typeof t.then=="function"&&t.catch&&typeof t.catch=="function"?w.promise:typeof Map<"u"&&t instanceof Map?w.map:typeof Set<"u"&&t instanceof Set?w.set:typeof Date<"u"&&t instanceof Date?w.date:w.object;default:return w.unknown}},p=P.arrayToEnum(["invalid_type","invalid_literal","custom","invalid_union","invalid_union_discriminator","invalid_enum_value","unrecognized_keys","invalid_arguments","invalid_return_type","invalid_date","invalid_string","too_small","too_big","invalid_intersection_types","not_multiple_of","not_finite"]);class K extends Error{get errors(){return this.issues}constructor(e){super(),this.issues=[],this.addIssue=s=>{this.issues=[...this.issues,s]},this.addIssues=(s=[])=>{this.issues=[...this.issues,...s]};const n=new.target.prototype;Object.setPrototypeOf?Object.setPrototypeOf(this,n):this.__proto__=n,this.name="ZodError",this.issues=e}format(e){const n=e||function(o){return o.message},s={_errors:[]},a=o=>{for(const i of o.issues)if(i.code==="invalid_union")i.unionErrors.map(a);else if(i.code==="invalid_return_type")a(i.returnTypeError);else if(i.code==="invalid_arguments")a(i.argumentsError);else if(i.path.length===0)s._errors.push(n(i));else{let l=s,d=0;for(;d<i.path.length;){const h=i.path[d];d===i.path.length-1?(l[h]=l[h]||{_errors:[]},l[h]._errors.push(n(i))):l[h]=l[h]||{_errors:[]},l=l[h],d++}}};return a(this),s}static assert(e){if(!(e instanceof K))throw new Error(`Not a ZodError: ${e}`)}toString(){return this.message}get message(){return JSON.stringify(this.issues,P.jsonStringifyReplacer,2)}get isEmpty(){return this.issues.length===0}flatten(e=n=>n.message){const n={},s=[];for(const a of this.issues)if(a.path.length>0){const o=a.path[0];n[o]=n[o]||[],n[o].push(e(a))}else s.push(e(a));return{formErrors:s,fieldErrors:n}}get formErrors(){return this.flatten()}}K.create=t=>new K(t);const Ue=(t,e)=>{let n;switch(t.code){case p.invalid_type:t.received===w.undefined?n="Required":n=`Expected ${t.expected}, received ${t.received}`;break;case p.invalid_literal:n=`Invalid literal value, expected ${JSON.stringify(t.expected,P.jsonStringifyReplacer)}`;break;case p.unrecognized_keys:n=`Unrecognized key(s) in object: ${P.joinValues(t.keys,", ")}`;break;case p.invalid_union:n="Invalid input";break;case p.invalid_union_discriminator:n=`Invalid discriminator value. Expected ${P.joinValues(t.options)}`;break;case p.invalid_enum_value:n=`Invalid enum value. Expected ${P.joinValues(t.options)}, received '${t.received}'`;break;case p.invalid_arguments:n="Invalid function arguments";break;case p.invalid_return_type:n="Invalid function return type";break;case p.invalid_date:n="Invalid date";break;case p.invalid_string:typeof t.validation=="object"?"includes"in t.validation?(n=`Invalid input: must include "${t.validation.includes}"`,typeof t.validation.position=="number"&&(n=`${n} at one or more positions greater than or equal to ${t.validation.position}`)):"startsWith"in t.validation?n=`Invalid input: must start with "${t.validation.startsWith}"`:"endsWith"in t.validation?n=`Invalid input: must end with "${t.validation.endsWith}"`:P.assertNever(t.validation):t.validation!=="regex"?n=`Invalid ${t.validation}`:n="Invalid";break;case p.too_small:t.type==="array"?n=`Array must contain ${t.exact?"exactly":t.inclusive?"at least":"more than"} ${t.minimum} element(s)`:t.type==="string"?n=`String must contain ${t.exact?"exactly":t.inclusive?"at least":"over"} ${t.minimum} character(s)`:t.type==="number"?n=`Number must be ${t.exact?"exactly equal to ":t.inclusive?"greater than or equal to ":"greater than "}${t.minimum}`:t.type==="bigint"?n=`Number must be ${t.exact?"exactly equal to ":t.inclusive?"greater than or equal to ":"greater than "}${t.minimum}`:t.type==="date"?n=`Date must be ${t.exact?"exactly equal to ":t.inclusive?"greater than or equal to ":"greater than "}${new Date(Number(t.minimum))}`:n="Invalid input";break;case p.too_big:t.type==="array"?n=`Array must contain ${t.exact?"exactly":t.inclusive?"at most":"less than"} ${t.maximum} element(s)`:t.type==="string"?n=`String must contain ${t.exact?"exactly":t.inclusive?"at most":"under"} ${t.maximum} character(s)`:t.type==="number"?n=`Number must be ${t.exact?"exactly":t.inclusive?"less than or equal to":"less than"} ${t.maximum}`:t.type==="bigint"?n=`BigInt must be ${t.exact?"exactly":t.inclusive?"less than or equal to":"less than"} ${t.maximum}`:t.type==="date"?n=`Date must be ${t.exact?"exactly":t.inclusive?"smaller than or equal to":"smaller than"} ${new Date(Number(t.maximum))}`:n="Invalid input";break;case p.custom:n="Invalid input";break;case p.invalid_intersection_types:n="Intersection results could not be merged";break;case p.not_multiple_of:n=`Number must be a multiple of ${t.multipleOf}`;break;case p.not_finite:n="Number must be finite";break;default:n=e.defaultError,P.assertNever(t)}return{message:n}};let ml=Ue;function pl(){return ml}const fl=t=>{const{data:e,path:n,errorMaps:s,issueData:a}=t,o=[...n,...a.path||[]],i={...a,path:o};if(a.message!==void 0)return{...a,path:o,message:a.message};let l="";const d=s.filter(h=>!!h).slice().reverse();for(const h of d)l=h(i,{data:e,defaultError:l}).message;return{...a,path:o,message:l}};function g(t,e){const n=pl(),s=fl({issueData:e,data:t.data,path:t.path,errorMaps:[t.common.contextualErrorMap,t.schemaErrorMap,n,n===Ue?void 0:Ue].filter(a=>!!a)});t.common.issues.push(s)}class L{constructor(){this.value="valid"}dirty(){this.value==="valid"&&(this.value="dirty")}abort(){this.value!=="aborted"&&(this.value="aborted")}static mergeArray(e,n){const s=[];for(const a of n){if(a.status==="aborted")return S;a.status==="dirty"&&e.dirty(),s.push(a.value)}return{status:e.value,value:s}}static async mergeObjectAsync(e,n){const s=[];for(const a of n){const o=await a.key,i=await a.value;s.push({key:o,value:i})}return L.mergeObjectSync(e,s)}static mergeObjectSync(e,n){const s={};for(const a of n){const{key:o,value:i}=a;if(o.status==="aborted"||i.status==="aborted")return S;o.status==="dirty"&&e.dirty(),i.status==="dirty"&&e.dirty(),o.value!=="__proto__"&&(typeof i.value<"u"||a.alwaysSet)&&(s[o.value]=i.value)}return{status:e.value,value:s}}}const S=Object.freeze({status:"aborted"}),fe=t=>({status:"dirty",value:t}),W=t=>({status:"valid",value:t}),ut=t=>t.status==="aborted",mt=t=>t.status==="dirty",he=t=>t.status==="valid",Ae=t=>typeof Promise<"u"&&t instanceof Promise;var y;(function(t){t.errToObj=e=>typeof e=="string"?{message:e}:e||{},t.toString=e=>typeof e=="string"?e:e==null?void 0:e.message})(y||(y={}));class Z{constructor(e,n,s,a){this._cachedPath=[],this.parent=e,this.data=n,this._path=s,this._key=a}get path(){return this._cachedPath.length||(Array.isArray(this._key)?this._cachedPath.push(...this._path,...this._key):this._cachedPath.push(...this._path,this._key)),this._cachedPath}}const pt=(t,e)=>{if(he(e))return{success:!0,data:e.value};if(!t.common.issues.length)throw new Error("Validation failed but no issues detected.");return{success:!1,get error(){if(this._error)return this._error;const n=new K(t.common.issues);return this._error=n,this._error}}};function $(t){if(!t)return{};const{errorMap:e,invalid_type_error:n,required_error:s,description:a}=t;if(e&&(n||s))throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);return e?{errorMap:e,description:a}:{errorMap:(i,l)=>{const{message:d}=t;return i.code==="invalid_enum_value"?{message:d??l.defaultError}:typeof l.data>"u"?{message:d??s??l.defaultError}:i.code!=="invalid_type"?{message:l.defaultError}:{message:d??n??l.defaultError}},description:a}}class z{get description(){return this._def.description}_getType(e){return J(e.data)}_getOrReturnCtx(e,n){return n||{common:e.parent.common,data:e.data,parsedType:J(e.data),schemaErrorMap:this._def.errorMap,path:e.path,parent:e.parent}}_processInputParams(e){return{status:new L,ctx:{common:e.parent.common,data:e.data,parsedType:J(e.data),schemaErrorMap:this._def.errorMap,path:e.path,parent:e.parent}}}_parseSync(e){const n=this._parse(e);if(Ae(n))throw new Error("Synchronous parse encountered promise.");return n}_parseAsync(e){const n=this._parse(e);return Promise.resolve(n)}parse(e,n){const s=this.safeParse(e,n);if(s.success)return s.data;throw s.error}safeParse(e,n){const s={common:{issues:[],async:(n==null?void 0:n.async)??!1,contextualErrorMap:n==null?void 0:n.errorMap},path:(n==null?void 0:n.path)||[],schemaErrorMap:this._def.errorMap,parent:null,data:e,parsedType:J(e)},a=this._parseSync({data:e,path:s.path,parent:s});return pt(s,a)}"~validate"(e){var s,a;const n={common:{issues:[],async:!!this["~standard"].async},path:[],schemaErrorMap:this._def.errorMap,parent:null,data:e,parsedType:J(e)};if(!this["~standard"].async)try{const o=this._parseSync({data:e,path:[],parent:n});return he(o)?{value:o.value}:{issues:n.common.issues}}catch(o){(a=(s=o==null?void 0:o.message)==null?void 0:s.toLowerCase())!=null&&a.includes("encountered")&&(this["~standard"].async=!0),n.common={issues:[],async:!0}}return this._parseAsync({data:e,path:[],parent:n}).then(o=>he(o)?{value:o.value}:{issues:n.common.issues})}async parseAsync(e,n){const s=await this.safeParseAsync(e,n);if(s.success)return s.data;throw s.error}async safeParseAsync(e,n){const s={common:{issues:[],contextualErrorMap:n==null?void 0:n.errorMap,async:!0},path:(n==null?void 0:n.path)||[],schemaErrorMap:this._def.errorMap,parent:null,data:e,parsedType:J(e)},a=this._parse({data:e,path:s.path,parent:s}),o=await(Ae(a)?a:Promise.resolve(a));return pt(s,o)}refine(e,n){const s=a=>typeof n=="string"||typeof n>"u"?{message:n}:typeof n=="function"?n(a):n;return this._refinement((a,o)=>{const i=e(a),l=()=>o.addIssue({code:p.custom,...s(a)});return typeof Promise<"u"&&i instanceof Promise?i.then(d=>d?!0:(l(),!1)):i?!0:(l(),!1)})}refinement(e,n){return this._refinement((s,a)=>e(s)?!0:(a.addIssue(typeof n=="function"?n(s,a):n),!1))}_refinement(e){return new ae({schema:this,typeName:_.ZodEffects,effect:{type:"refinement",refinement:e}})}superRefine(e){return this._refinement(e)}constructor(e){this.spa=this.safeParseAsync,this._def=e,this.parse=this.parse.bind(this),this.safeParse=this.safeParse.bind(this),this.parseAsync=this.parseAsync.bind(this),this.safeParseAsync=this.safeParseAsync.bind(this),this.spa=this.spa.bind(this),this.refine=this.refine.bind(this),this.refinement=this.refinement.bind(this),this.superRefine=this.superRefine.bind(this),this.optional=this.optional.bind(this),this.nullable=this.nullable.bind(this),this.nullish=this.nullish.bind(this),this.array=this.array.bind(this),this.promise=this.promise.bind(this),this.or=this.or.bind(this),this.and=this.and.bind(this),this.transform=this.transform.bind(this),this.brand=this.brand.bind(this),this.default=this.default.bind(this),this.catch=this.catch.bind(this),this.describe=this.describe.bind(this),this.pipe=this.pipe.bind(this),this.readonly=this.readonly.bind(this),this.isNullable=this.isNullable.bind(this),this.isOptional=this.isOptional.bind(this),this["~standard"]={version:1,vendor:"zod",validate:n=>this["~validate"](n)}}optional(){return U.create(this,this._def)}nullable(){return oe.create(this,this._def)}nullish(){return this.nullable().optional()}array(){return B.create(this)}promise(){return Le.create(this,this._def)}or(e){return we.create([this,e],this._def)}and(e){return Ee.create(this,e,this._def)}transform(e){return new ae({...$(this._def),schema:this,typeName:_.ZodEffects,effect:{type:"transform",transform:e}})}default(e){const n=typeof e=="function"?e:()=>e;return new qe({...$(this._def),innerType:this,defaultValue:n,typeName:_.ZodDefault})}brand(){return new Ll({typeName:_.ZodBranded,type:this,...$(this._def)})}catch(e){const n=typeof e=="function"?e:()=>e;return new Qe({...$(this._def),innerType:this,catchValue:n,typeName:_.ZodCatch})}describe(e){const n=this.constructor;return new n({...this._def,description:e})}pipe(e){return st.create(this,e)}readonly(){return Xe.create(this)}isOptional(){return this.safeParse(void 0).success}isNullable(){return this.safeParse(null).success}}const gl=/^c[^\s-]{8,}$/i,bl=/^[0-9a-z]+$/,wl=/^[0-9A-HJKMNP-TV-Z]{26}$/i,yl=/^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i,vl=/^[a-z0-9_-]{21}$/i,kl=/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/,_l=/^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/,Sl=/^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i,Tl="^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$";let Ge;const $l=/^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/,xl=/^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/,zl=/^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/,jl=/^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/,Pl=/^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/,Rl=/^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/,Ct="((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))",Ol=new RegExp(`^${Ct}$`);function Vt(t){let e="[0-5]\\d";t.precision?e=`${e}\\.\\d{${t.precision}}`:t.precision==null&&(e=`${e}(\\.\\d+)?`);const n=t.precision?"+":"?";return`([01]\\d|2[0-3]):[0-5]\\d(:${e})${n}`}function Cl(t){return new RegExp(`^${Vt(t)}$`)}function Vl(t){let e=`${Ct}T${Vt(t)}`;const n=[];return n.push(t.local?"Z?":"Z"),t.offset&&n.push("([+-]\\d{2}:?\\d{2})"),e=`${e}(${n.join("|")})`,new RegExp(`^${e}$`)}function Al(t,e){return!!((e==="v4"||!e)&&$l.test(t)||(e==="v6"||!e)&&zl.test(t))}function Dl(t,e){if(!kl.test(t))return!1;try{const[n]=t.split(".");if(!n)return!1;const s=n.replace(/-/g,"+").replace(/_/g,"/").padEnd(n.length+(4-n.length%4)%4,"="),a=JSON.parse(atob(s));return!(typeof a!="object"||a===null||"typ"in a&&(a==null?void 0:a.typ)!=="JWT"||!a.alg||e&&a.alg!==e)}catch{return!1}}function Ml(t,e){return!!((e==="v4"||!e)&&xl.test(t)||(e==="v6"||!e)&&jl.test(t))}class F extends z{_parse(e){if(this._def.coerce&&(e.data=String(e.data)),this._getType(e)!==w.string){const o=this._getOrReturnCtx(e);return g(o,{code:p.invalid_type,expected:w.string,received:o.parsedType}),S}const s=new L;let a;for(const o of this._def.checks)if(o.kind==="min")e.data.length<o.value&&(a=this._getOrReturnCtx(e,a),g(a,{code:p.too_small,minimum:o.value,type:"string",inclusive:!0,exact:!1,message:o.message}),s.dirty());else if(o.kind==="max")e.data.length>o.value&&(a=this._getOrReturnCtx(e,a),g(a,{code:p.too_big,maximum:o.value,type:"string",inclusive:!0,exact:!1,message:o.message}),s.dirty());else if(o.kind==="length"){const i=e.data.length>o.value,l=e.data.length<o.value;(i||l)&&(a=this._getOrReturnCtx(e,a),i?g(a,{code:p.too_big,maximum:o.value,type:"string",inclusive:!0,exact:!0,message:o.message}):l&&g(a,{code:p.too_small,minimum:o.value,type:"string",inclusive:!0,exact:!0,message:o.message}),s.dirty())}else if(o.kind==="email")Sl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"email",code:p.invalid_string,message:o.message}),s.dirty());else if(o.kind==="emoji")Ge||(Ge=new RegExp(Tl,"u")),Ge.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"emoji",code:p.invalid_string,message:o.message}),s.dirty());else if(o.kind==="uuid")yl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"uuid",code:p.invalid_string,message:o.message}),s.dirty());else if(o.kind==="nanoid")vl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"nanoid",code:p.invalid_string,message:o.message}),s.dirty());else if(o.kind==="cuid")gl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"cuid",code:p.invalid_string,message:o.message}),s.dirty());else if(o.kind==="cuid2")bl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"cuid2",code:p.invalid_string,message:o.message}),s.dirty());else if(o.kind==="ulid")wl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"ulid",code:p.invalid_string,message:o.message}),s.dirty());else if(o.kind==="url")try{new URL(e.data)}catch{a=this._getOrReturnCtx(e,a),g(a,{validation:"url",code:p.invalid_string,message:o.message}),s.dirty()}else o.kind==="regex"?(o.regex.lastIndex=0,o.regex.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"regex",code:p.invalid_string,message:o.message}),s.dirty())):o.kind==="trim"?e.data=e.data.trim():o.kind==="includes"?e.data.includes(o.value,o.position)||(a=this._getOrReturnCtx(e,a),g(a,{code:p.invalid_string,validation:{includes:o.value,position:o.position},message:o.message}),s.dirty()):o.kind==="toLowerCase"?e.data=e.data.toLowerCase():o.kind==="toUpperCase"?e.data=e.data.toUpperCase():o.kind==="startsWith"?e.data.startsWith(o.value)||(a=this._getOrReturnCtx(e,a),g(a,{code:p.invalid_string,validation:{startsWith:o.value},message:o.message}),s.dirty()):o.kind==="endsWith"?e.data.endsWith(o.value)||(a=this._getOrReturnCtx(e,a),g(a,{code:p.invalid_string,validation:{endsWith:o.value},message:o.message}),s.dirty()):o.kind==="datetime"?Vl(o).test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{code:p.invalid_string,validation:"datetime",message:o.message}),s.dirty()):o.kind==="date"?Ol.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{code:p.invalid_string,validation:"date",message:o.message}),s.dirty()):o.kind==="time"?Cl(o).test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{code:p.invalid_string,validation:"time",message:o.message}),s.dirty()):o.kind==="duration"?_l.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"duration",code:p.invalid_string,message:o.message}),s.dirty()):o.kind==="ip"?Al(e.data,o.version)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"ip",code:p.invalid_string,message:o.message}),s.dirty()):o.kind==="jwt"?Dl(e.data,o.alg)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"jwt",code:p.invalid_string,message:o.message}),s.dirty()):o.kind==="cidr"?Ml(e.data,o.version)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"cidr",code:p.invalid_string,message:o.message}),s.dirty()):o.kind==="base64"?Pl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"base64",code:p.invalid_string,message:o.message}),s.dirty()):o.kind==="base64url"?Rl.test(e.data)||(a=this._getOrReturnCtx(e,a),g(a,{validation:"base64url",code:p.invalid_string,message:o.message}),s.dirty()):P.assertNever(o);return{status:s.value,value:e.data}}_regex(e,n,s){return this.refinement(a=>e.test(a),{validation:n,code:p.invalid_string,...y.errToObj(s)})}_addCheck(e){return new F({...this._def,checks:[...this._def.checks,e]})}email(e){return this._addCheck({kind:"email",...y.errToObj(e)})}url(e){return this._addCheck({kind:"url",...y.errToObj(e)})}emoji(e){return this._addCheck({kind:"emoji",...y.errToObj(e)})}uuid(e){return this._addCheck({kind:"uuid",...y.errToObj(e)})}nanoid(e){return this._addCheck({kind:"nanoid",...y.errToObj(e)})}cuid(e){return this._addCheck({kind:"cuid",...y.errToObj(e)})}cuid2(e){return this._addCheck({kind:"cuid2",...y.errToObj(e)})}ulid(e){return this._addCheck({kind:"ulid",...y.errToObj(e)})}base64(e){return this._addCheck({kind:"base64",...y.errToObj(e)})}base64url(e){return this._addCheck({kind:"base64url",...y.errToObj(e)})}jwt(e){return this._addCheck({kind:"jwt",...y.errToObj(e)})}ip(e){return this._addCheck({kind:"ip",...y.errToObj(e)})}cidr(e){return this._addCheck({kind:"cidr",...y.errToObj(e)})}datetime(e){return typeof e=="string"?this._addCheck({kind:"datetime",precision:null,offset:!1,local:!1,message:e}):this._addCheck({kind:"datetime",precision:typeof(e==null?void 0:e.precision)>"u"?null:e==null?void 0:e.precision,offset:(e==null?void 0:e.offset)??!1,local:(e==null?void 0:e.local)??!1,...y.errToObj(e==null?void 0:e.message)})}date(e){return this._addCheck({kind:"date",message:e})}time(e){return typeof e=="string"?this._addCheck({kind:"time",precision:null,message:e}):this._addCheck({kind:"time",precision:typeof(e==null?void 0:e.precision)>"u"?null:e==null?void 0:e.precision,...y.errToObj(e==null?void 0:e.message)})}duration(e){return this._addCheck({kind:"duration",...y.errToObj(e)})}regex(e,n){return this._addCheck({kind:"regex",regex:e,...y.errToObj(n)})}includes(e,n){return this._addCheck({kind:"includes",value:e,position:n==null?void 0:n.position,...y.errToObj(n==null?void 0:n.message)})}startsWith(e,n){return this._addCheck({kind:"startsWith",value:e,...y.errToObj(n)})}endsWith(e,n){return this._addCheck({kind:"endsWith",value:e,...y.errToObj(n)})}min(e,n){return this._addCheck({kind:"min",value:e,...y.errToObj(n)})}max(e,n){return this._addCheck({kind:"max",value:e,...y.errToObj(n)})}length(e,n){return this._addCheck({kind:"length",value:e,...y.errToObj(n)})}nonempty(e){return this.min(1,y.errToObj(e))}trim(){return new F({...this._def,checks:[...this._def.checks,{kind:"trim"}]})}toLowerCase(){return new F({...this._def,checks:[...this._def.checks,{kind:"toLowerCase"}]})}toUpperCase(){return new F({...this._def,checks:[...this._def.checks,{kind:"toUpperCase"}]})}get isDatetime(){return!!this._def.checks.find(e=>e.kind==="datetime")}get isDate(){return!!this._def.checks.find(e=>e.kind==="date")}get isTime(){return!!this._def.checks.find(e=>e.kind==="time")}get isDuration(){return!!this._def.checks.find(e=>e.kind==="duration")}get isEmail(){return!!this._def.checks.find(e=>e.kind==="email")}get isURL(){return!!this._def.checks.find(e=>e.kind==="url")}get isEmoji(){return!!this._def.checks.find(e=>e.kind==="emoji")}get isUUID(){return!!this._def.checks.find(e=>e.kind==="uuid")}get isNANOID(){return!!this._def.checks.find(e=>e.kind==="nanoid")}get isCUID(){return!!this._def.checks.find(e=>e.kind==="cuid")}get isCUID2(){return!!this._def.checks.find(e=>e.kind==="cuid2")}get isULID(){return!!this._def.checks.find(e=>e.kind==="ulid")}get isIP(){return!!this._def.checks.find(e=>e.kind==="ip")}get isCIDR(){return!!this._def.checks.find(e=>e.kind==="cidr")}get isBase64(){return!!this._def.checks.find(e=>e.kind==="base64")}get isBase64url(){return!!this._def.checks.find(e=>e.kind==="base64url")}get minLength(){let e=null;for(const n of this._def.checks)n.kind==="min"&&(e===null||n.value>e)&&(e=n.value);return e}get maxLength(){let e=null;for(const n of this._def.checks)n.kind==="max"&&(e===null||n.value<e)&&(e=n.value);return e}}F.create=t=>new F({checks:[],typeName:_.ZodString,coerce:(t==null?void 0:t.coerce)??!1,...$(t)});function El(t,e){const n=(t.toString().split(".")[1]||"").length,s=(e.toString().split(".")[1]||"").length,a=n>s?n:s,o=Number.parseInt(t.toFixed(a).replace(".","")),i=Number.parseInt(e.toFixed(a).replace(".",""));return o%i/10**a}class ne extends z{constructor(){super(...arguments),this.min=this.gte,this.max=this.lte,this.step=this.multipleOf}_parse(e){if(this._def.coerce&&(e.data=Number(e.data)),this._getType(e)!==w.number){const o=this._getOrReturnCtx(e);return g(o,{code:p.invalid_type,expected:w.number,received:o.parsedType}),S}let s;const a=new L;for(const o of this._def.checks)o.kind==="int"?P.isInteger(e.data)||(s=this._getOrReturnCtx(e,s),g(s,{code:p.invalid_type,expected:"integer",received:"float",message:o.message}),a.dirty()):o.kind==="min"?(o.inclusive?e.data<o.value:e.data<=o.value)&&(s=this._getOrReturnCtx(e,s),g(s,{code:p.too_small,minimum:o.value,type:"number",inclusive:o.inclusive,exact:!1,message:o.message}),a.dirty()):o.kind==="max"?(o.inclusive?e.data>o.value:e.data>=o.value)&&(s=this._getOrReturnCtx(e,s),g(s,{code:p.too_big,maximum:o.value,type:"number",inclusive:o.inclusive,exact:!1,message:o.message}),a.dirty()):o.kind==="multipleOf"?El(e.data,o.value)!==0&&(s=this._getOrReturnCtx(e,s),g(s,{code:p.not_multiple_of,multipleOf:o.value,message:o.message}),a.dirty()):o.kind==="finite"?Number.isFinite(e.data)||(s=this._getOrReturnCtx(e,s),g(s,{code:p.not_finite,message:o.message}),a.dirty()):P.assertNever(o);return{status:a.value,value:e.data}}gte(e,n){return this.setLimit("min",e,!0,y.toString(n))}gt(e,n){return this.setLimit("min",e,!1,y.toString(n))}lte(e,n){return this.setLimit("max",e,!0,y.toString(n))}lt(e,n){return this.setLimit("max",e,!1,y.toString(n))}setLimit(e,n,s,a){return new ne({...this._def,checks:[...this._def.checks,{kind:e,value:n,inclusive:s,message:y.toString(a)}]})}_addCheck(e){return new ne({...this._def,checks:[...this._def.checks,e]})}int(e){return this._addCheck({kind:"int",message:y.toString(e)})}positive(e){return this._addCheck({kind:"min",value:0,inclusive:!1,message:y.toString(e)})}negative(e){return this._addCheck({kind:"max",value:0,inclusive:!1,message:y.toString(e)})}nonpositive(e){return this._addCheck({kind:"max",value:0,inclusive:!0,message:y.toString(e)})}nonnegative(e){return this._addCheck({kind:"min",value:0,inclusive:!0,message:y.toString(e)})}multipleOf(e,n){return this._addCheck({kind:"multipleOf",value:e,message:y.toString(n)})}finite(e){return this._addCheck({kind:"finite",message:y.toString(e)})}safe(e){return this._addCheck({kind:"min",inclusive:!0,value:Number.MIN_SAFE_INTEGER,message:y.toString(e)})._addCheck({kind:"max",inclusive:!0,value:Number.MAX_SAFE_INTEGER,message:y.toString(e)})}get minValue(){let e=null;for(const n of this._def.checks)n.kind==="min"&&(e===null||n.value>e)&&(e=n.value);return e}get maxValue(){let e=null;for(const n of this._def.checks)n.kind==="max"&&(e===null||n.value<e)&&(e=n.value);return e}get isInt(){return!!this._def.checks.find(e=>e.kind==="int"||e.kind==="multipleOf"&&P.isInteger(e.value))}get isFinite(){let e=null,n=null;for(const s of this._def.checks){if(s.kind==="finite"||s.kind==="int"||s.kind==="multipleOf")return!0;s.kind==="min"?(n===null||s.value>n)&&(n=s.value):s.kind==="max"&&(e===null||s.value<e)&&(e=s.value)}return Number.isFinite(n)&&Number.isFinite(e)}}ne.create=t=>new ne({checks:[],typeName:_.ZodNumber,coerce:(t==null?void 0:t.coerce)||!1,...$(t)});class be extends z{constructor(){super(...arguments),this.min=this.gte,this.max=this.lte}_parse(e){if(this._def.coerce)try{e.data=BigInt(e.data)}catch{return this._getInvalidInput(e)}if(this._getType(e)!==w.bigint)return this._getInvalidInput(e);let s;const a=new L;for(const o of this._def.checks)o.kind==="min"?(o.inclusive?e.data<o.value:e.data<=o.value)&&(s=this._getOrReturnCtx(e,s),g(s,{code:p.too_small,type:"bigint",minimum:o.value,inclusive:o.inclusive,message:o.message}),a.dirty()):o.kind==="max"?(o.inclusive?e.data>o.value:e.data>=o.value)&&(s=this._getOrReturnCtx(e,s),g(s,{code:p.too_big,type:"bigint",maximum:o.value,inclusive:o.inclusive,message:o.message}),a.dirty()):o.kind==="multipleOf"?e.data%o.value!==BigInt(0)&&(s=this._getOrReturnCtx(e,s),g(s,{code:p.not_multiple_of,multipleOf:o.value,message:o.message}),a.dirty()):P.assertNever(o);return{status:a.value,value:e.data}}_getInvalidInput(e){const n=this._getOrReturnCtx(e);return g(n,{code:p.invalid_type,expected:w.bigint,received:n.parsedType}),S}gte(e,n){return this.setLimit("min",e,!0,y.toString(n))}gt(e,n){return this.setLimit("min",e,!1,y.toString(n))}lte(e,n){return this.setLimit("max",e,!0,y.toString(n))}lt(e,n){return this.setLimit("max",e,!1,y.toString(n))}setLimit(e,n,s,a){return new be({...this._def,checks:[...this._def.checks,{kind:e,value:n,inclusive:s,message:y.toString(a)}]})}_addCheck(e){return new be({...this._def,checks:[...this._def.checks,e]})}positive(e){return this._addCheck({kind:"min",value:BigInt(0),inclusive:!1,message:y.toString(e)})}negative(e){return this._addCheck({kind:"max",value:BigInt(0),inclusive:!1,message:y.toString(e)})}nonpositive(e){return this._addCheck({kind:"max",value:BigInt(0),inclusive:!0,message:y.toString(e)})}nonnegative(e){return this._addCheck({kind:"min",value:BigInt(0),inclusive:!0,message:y.toString(e)})}multipleOf(e,n){return this._addCheck({kind:"multipleOf",value:e,message:y.toString(n)})}get minValue(){let e=null;for(const n of this._def.checks)n.kind==="min"&&(e===null||n.value>e)&&(e=n.value);return e}get maxValue(){let e=null;for(const n of this._def.checks)n.kind==="max"&&(e===null||n.value<e)&&(e=n.value);return e}}be.create=t=>new be({checks:[],typeName:_.ZodBigInt,coerce:(t==null?void 0:t.coerce)??!1,...$(t)});class De extends z{_parse(e){if(this._def.coerce&&(e.data=!!e.data),this._getType(e)!==w.boolean){const s=this._getOrReturnCtx(e);return g(s,{code:p.invalid_type,expected:w.boolean,received:s.parsedType}),S}return W(e.data)}}De.create=t=>new De({typeName:_.ZodBoolean,coerce:(t==null?void 0:t.coerce)||!1,...$(t)});class Me extends z{_parse(e){if(this._def.coerce&&(e.data=new Date(e.data)),this._getType(e)!==w.date){const o=this._getOrReturnCtx(e);return g(o,{code:p.invalid_type,expected:w.date,received:o.parsedType}),S}if(Number.isNaN(e.data.getTime())){const o=this._getOrReturnCtx(e);return g(o,{code:p.invalid_date}),S}const s=new L;let a;for(const o of this._def.checks)o.kind==="min"?e.data.getTime()<o.value&&(a=this._getOrReturnCtx(e,a),g(a,{code:p.too_small,message:o.message,inclusive:!0,exact:!1,minimum:o.value,type:"date"}),s.dirty()):o.kind==="max"?e.data.getTime()>o.value&&(a=this._getOrReturnCtx(e,a),g(a,{code:p.too_big,message:o.message,inclusive:!0,exact:!1,maximum:o.value,type:"date"}),s.dirty()):P.assertNever(o);return{status:s.value,value:new Date(e.data.getTime())}}_addCheck(e){return new Me({...this._def,checks:[...this._def.checks,e]})}min(e,n){return this._addCheck({kind:"min",value:e.getTime(),message:y.toString(n)})}max(e,n){return this._addCheck({kind:"max",value:e.getTime(),message:y.toString(n)})}get minDate(){let e=null;for(const n of this._def.checks)n.kind==="min"&&(e===null||n.value>e)&&(e=n.value);return e!=null?new Date(e):null}get maxDate(){let e=null;for(const n of this._def.checks)n.kind==="max"&&(e===null||n.value<e)&&(e=n.value);return e!=null?new Date(e):null}}Me.create=t=>new Me({checks:[],coerce:(t==null?void 0:t.coerce)||!1,typeName:_.ZodDate,...$(t)});class ft extends z{_parse(e){if(this._getType(e)!==w.symbol){const s=this._getOrReturnCtx(e);return g(s,{code:p.invalid_type,expected:w.symbol,received:s.parsedType}),S}return W(e.data)}}ft.create=t=>new ft({typeName:_.ZodSymbol,...$(t)});class gt extends z{_parse(e){if(this._getType(e)!==w.undefined){const s=this._getOrReturnCtx(e);return g(s,{code:p.invalid_type,expected:w.undefined,received:s.parsedType}),S}return W(e.data)}}gt.create=t=>new gt({typeName:_.ZodUndefined,...$(t)});class Ke extends z{_parse(e){if(this._getType(e)!==w.null){const s=this._getOrReturnCtx(e);return g(s,{code:p.invalid_type,expected:w.null,received:s.parsedType}),S}return W(e.data)}}Ke.create=t=>new Ke({typeName:_.ZodNull,...$(t)});class bt extends z{constructor(){super(...arguments),this._any=!0}_parse(e){return W(e.data)}}bt.create=t=>new bt({typeName:_.ZodAny,...$(t)});class Je extends z{constructor(){super(...arguments),this._unknown=!0}_parse(e){return W(e.data)}}Je.create=t=>new Je({typeName:_.ZodUnknown,...$(t)});class Q extends z{_parse(e){const n=this._getOrReturnCtx(e);return g(n,{code:p.invalid_type,expected:w.never,received:n.parsedType}),S}}Q.create=t=>new Q({typeName:_.ZodNever,...$(t)});class wt extends z{_parse(e){if(this._getType(e)!==w.undefined){const s=this._getOrReturnCtx(e);return g(s,{code:p.invalid_type,expected:w.void,received:s.parsedType}),S}return W(e.data)}}wt.create=t=>new wt({typeName:_.ZodVoid,...$(t)});class B extends z{_parse(e){const{ctx:n,status:s}=this._processInputParams(e),a=this._def;if(n.parsedType!==w.array)return g(n,{code:p.invalid_type,expected:w.array,received:n.parsedType}),S;if(a.exactLength!==null){const i=n.data.length>a.exactLength.value,l=n.data.length<a.exactLength.value;(i||l)&&(g(n,{code:i?p.too_big:p.too_small,minimum:l?a.exactLength.value:void 0,maximum:i?a.exactLength.value:void 0,type:"array",inclusive:!0,exact:!0,message:a.exactLength.message}),s.dirty())}if(a.minLength!==null&&n.data.length<a.minLength.value&&(g(n,{code:p.too_small,minimum:a.minLength.value,type:"array",inclusive:!0,exact:!1,message:a.minLength.message}),s.dirty()),a.maxLength!==null&&n.data.length>a.maxLength.value&&(g(n,{code:p.too_big,maximum:a.maxLength.value,type:"array",inclusive:!0,exact:!1,message:a.maxLength.message}),s.dirty()),n.common.async)return Promise.all([...n.data].map((i,l)=>a.type._parseAsync(new Z(n,i,n.path,l)))).then(i=>L.mergeArray(s,i));const o=[...n.data].map((i,l)=>a.type._parseSync(new Z(n,i,n.path,l)));return L.mergeArray(s,o)}get element(){return this._def.type}min(e,n){return new B({...this._def,minLength:{value:e,message:y.toString(n)}})}max(e,n){return new B({...this._def,maxLength:{value:e,message:y.toString(n)}})}length(e,n){return new B({...this._def,exactLength:{value:e,message:y.toString(n)}})}nonempty(e){return this.min(1,e)}}B.create=(t,e)=>new B({type:t,minLength:null,maxLength:null,exactLength:null,typeName:_.ZodArray,...$(e)});function de(t){if(t instanceof C){const e={};for(const n in t.shape){const s=t.shape[n];e[n]=U.create(de(s))}return new C({...t._def,shape:()=>e})}else return t instanceof B?new B({...t._def,type:de(t.element)}):t instanceof U?U.create(de(t.unwrap())):t instanceof oe?oe.create(de(t.unwrap())):t instanceof X?X.create(t.items.map(e=>de(e))):t}class C extends z{constructor(){super(...arguments),this._cached=null,this.nonstrict=this.passthrough,this.augment=this.extend}_getCached(){if(this._cached!==null)return this._cached;const e=this._def.shape(),n=P.objectKeys(e);return this._cached={shape:e,keys:n},this._cached}_parse(e){if(this._getType(e)!==w.object){const h=this._getOrReturnCtx(e);return g(h,{code:p.invalid_type,expected:w.object,received:h.parsedType}),S}const{status:s,ctx:a}=this._processInputParams(e),{shape:o,keys:i}=this._getCached(),l=[];if(!(this._def.catchall instanceof Q&&this._def.unknownKeys==="strip"))for(const h in a.data)i.includes(h)||l.push(h);const d=[];for(const h of i){const m=o[h],v=a.data[h];d.push({key:{status:"valid",value:h},value:m._parse(new Z(a,v,a.path,h)),alwaysSet:h in a.data})}if(this._def.catchall instanceof Q){const h=this._def.unknownKeys;if(h==="passthrough")for(const m of l)d.push({key:{status:"valid",value:m},value:{status:"valid",value:a.data[m]}});else if(h==="strict")l.length>0&&(g(a,{code:p.unrecognized_keys,keys:l}),s.dirty());else if(h!=="strip")throw new Error("Internal ZodObject error: invalid unknownKeys value.")}else{const h=this._def.catchall;for(const m of l){const v=a.data[m];d.push({key:{status:"valid",value:m},value:h._parse(new Z(a,v,a.path,m)),alwaysSet:m in a.data})}}return a.common.async?Promise.resolve().then(async()=>{const h=[];for(const m of d){const v=await m.key,O=await m.value;h.push({key:v,value:O,alwaysSet:m.alwaysSet})}return h}).then(h=>L.mergeObjectSync(s,h)):L.mergeObjectSync(s,d)}get shape(){return this._def.shape()}strict(e){return y.errToObj,new C({...this._def,unknownKeys:"strict",...e!==void 0?{errorMap:(n,s)=>{var o,i;const a=((i=(o=this._def).errorMap)==null?void 0:i.call(o,n,s).message)??s.defaultError;return n.code==="unrecognized_keys"?{message:y.errToObj(e).message??a}:{message:a}}}:{}})}strip(){return new C({...this._def,unknownKeys:"strip"})}passthrough(){return new C({...this._def,unknownKeys:"passthrough"})}extend(e){return new C({...this._def,shape:()=>({...this._def.shape(),...e})})}merge(e){return new C({unknownKeys:e._def.unknownKeys,catchall:e._def.catchall,shape:()=>({...this._def.shape(),...e._def.shape()}),typeName:_.ZodObject})}setKey(e,n){return this.augment({[e]:n})}catchall(e){return new C({...this._def,catchall:e})}pick(e){const n={};for(const s of P.objectKeys(e))e[s]&&this.shape[s]&&(n[s]=this.shape[s]);return new C({...this._def,shape:()=>n})}omit(e){const n={};for(const s of P.objectKeys(this.shape))e[s]||(n[s]=this.shape[s]);return new C({...this._def,shape:()=>n})}deepPartial(){return de(this)}partial(e){const n={};for(const s of P.objectKeys(this.shape)){const a=this.shape[s];e&&!e[s]?n[s]=a:n[s]=a.optional()}return new C({...this._def,shape:()=>n})}required(e){const n={};for(const s of P.objectKeys(this.shape))if(e&&!e[s])n[s]=this.shape[s];else{let o=this.shape[s];for(;o instanceof U;)o=o._def.innerType;n[s]=o}return new C({...this._def,shape:()=>n})}keyof(){return At(P.objectKeys(this.shape))}}C.create=(t,e)=>new C({shape:()=>t,unknownKeys:"strip",catchall:Q.create(),typeName:_.ZodObject,...$(e)});C.strictCreate=(t,e)=>new C({shape:()=>t,unknownKeys:"strict",catchall:Q.create(),typeName:_.ZodObject,...$(e)});C.lazycreate=(t,e)=>new C({shape:t,unknownKeys:"strip",catchall:Q.create(),typeName:_.ZodObject,...$(e)});class we extends z{_parse(e){const{ctx:n}=this._processInputParams(e),s=this._def.options;function a(o){for(const l of o)if(l.result.status==="valid")return l.result;for(const l of o)if(l.result.status==="dirty")return n.common.issues.push(...l.ctx.common.issues),l.result;const i=o.map(l=>new K(l.ctx.common.issues));return g(n,{code:p.invalid_union,unionErrors:i}),S}if(n.common.async)return Promise.all(s.map(async o=>{const i={...n,common:{...n.common,issues:[]},parent:null};return{result:await o._parseAsync({data:n.data,path:n.path,parent:i}),ctx:i}})).then(a);{let o;const i=[];for(const d of s){const h={...n,common:{...n.common,issues:[]},parent:null},m=d._parseSync({data:n.data,path:n.path,parent:h});if(m.status==="valid")return m;m.status==="dirty"&&!o&&(o={result:m,ctx:h}),h.common.issues.length&&i.push(h.common.issues)}if(o)return n.common.issues.push(...o.ctx.common.issues),o.result;const l=i.map(d=>new K(d));return g(n,{code:p.invalid_union,unionErrors:l}),S}}get options(){return this._def.options}}we.create=(t,e)=>new we({options:t,typeName:_.ZodUnion,...$(e)});function Ye(t,e){const n=J(t),s=J(e);if(t===e)return{valid:!0,data:t};if(n===w.object&&s===w.object){const a=P.objectKeys(e),o=P.objectKeys(t).filter(l=>a.indexOf(l)!==-1),i={...t,...e};for(const l of o){const d=Ye(t[l],e[l]);if(!d.valid)return{valid:!1};i[l]=d.data}return{valid:!0,data:i}}else if(n===w.array&&s===w.array){if(t.length!==e.length)return{valid:!1};const a=[];for(let o=0;o<t.length;o++){const i=t[o],l=e[o],d=Ye(i,l);if(!d.valid)return{valid:!1};a.push(d.data)}return{valid:!0,data:a}}else return n===w.date&&s===w.date&&+t==+e?{valid:!0,data:t}:{valid:!1}}class Ee extends z{_parse(e){const{status:n,ctx:s}=this._processInputParams(e),a=(o,i)=>{if(ut(o)||ut(i))return S;const l=Ye(o.value,i.value);return l.valid?((mt(o)||mt(i))&&n.dirty(),{status:n.value,value:l.data}):(g(s,{code:p.invalid_intersection_types}),S)};return s.common.async?Promise.all([this._def.left._parseAsync({data:s.data,path:s.path,parent:s}),this._def.right._parseAsync({data:s.data,path:s.path,parent:s})]).then(([o,i])=>a(o,i)):a(this._def.left._parseSync({data:s.data,path:s.path,parent:s}),this._def.right._parseSync({data:s.data,path:s.path,parent:s}))}}Ee.create=(t,e,n)=>new Ee({left:t,right:e,typeName:_.ZodIntersection,...$(n)});class X extends z{_parse(e){const{status:n,ctx:s}=this._processInputParams(e);if(s.parsedType!==w.array)return g(s,{code:p.invalid_type,expected:w.array,received:s.parsedType}),S;if(s.data.length<this._def.items.length)return g(s,{code:p.too_small,minimum:this._def.items.length,inclusive:!0,exact:!1,type:"array"}),S;!this._def.rest&&s.data.length>this._def.items.length&&(g(s,{code:p.too_big,maximum:this._def.items.length,inclusive:!0,exact:!1,type:"array"}),n.dirty());const o=[...s.data].map((i,l)=>{const d=this._def.items[l]||this._def.rest;return d?d._parse(new Z(s,i,s.path,l)):null}).filter(i=>!!i);return s.common.async?Promise.all(o).then(i=>L.mergeArray(n,i)):L.mergeArray(n,o)}get items(){return this._def.items}rest(e){return new X({...this._def,rest:e})}}X.create=(t,e)=>{if(!Array.isArray(t))throw new Error("You must pass an array of schemas to z.tuple([ ... ])");return new X({items:t,typeName:_.ZodTuple,rest:null,...$(e)})};class ye extends z{get keySchema(){return this._def.keyType}get valueSchema(){return this._def.valueType}_parse(e){const{status:n,ctx:s}=this._processInputParams(e);if(s.parsedType!==w.object)return g(s,{code:p.invalid_type,expected:w.object,received:s.parsedType}),S;const a=[],o=this._def.keyType,i=this._def.valueType;for(const l in s.data)a.push({key:o._parse(new Z(s,l,s.path,l)),value:i._parse(new Z(s,s.data[l],s.path,l)),alwaysSet:l in s.data});return s.common.async?L.mergeObjectAsync(n,a):L.mergeObjectSync(n,a)}get element(){return this._def.valueType}static create(e,n,s){return n instanceof z?new ye({keyType:e,valueType:n,typeName:_.ZodRecord,...$(s)}):new ye({keyType:F.create(),valueType:e,typeName:_.ZodRecord,...$(n)})}}class yt extends z{get keySchema(){return this._def.keyType}get valueSchema(){return this._def.valueType}_parse(e){const{status:n,ctx:s}=this._processInputParams(e);if(s.parsedType!==w.map)return g(s,{code:p.invalid_type,expected:w.map,received:s.parsedType}),S;const a=this._def.keyType,o=this._def.valueType,i=[...s.data.entries()].map(([l,d],h)=>({key:a._parse(new Z(s,l,s.path,[h,"key"])),value:o._parse(new Z(s,d,s.path,[h,"value"]))}));if(s.common.async){const l=new Map;return Promise.resolve().then(async()=>{for(const d of i){const h=await d.key,m=await d.value;if(h.status==="aborted"||m.status==="aborted")return S;(h.status==="dirty"||m.status==="dirty")&&n.dirty(),l.set(h.value,m.value)}return{status:n.value,value:l}})}else{const l=new Map;for(const d of i){const h=d.key,m=d.value;if(h.status==="aborted"||m.status==="aborted")return S;(h.status==="dirty"||m.status==="dirty")&&n.dirty(),l.set(h.value,m.value)}return{status:n.value,value:l}}}}yt.create=(t,e,n)=>new yt({valueType:e,keyType:t,typeName:_.ZodMap,...$(n)});class ve extends z{_parse(e){const{status:n,ctx:s}=this._processInputParams(e);if(s.parsedType!==w.set)return g(s,{code:p.invalid_type,expected:w.set,received:s.parsedType}),S;const a=this._def;a.minSize!==null&&s.data.size<a.minSize.value&&(g(s,{code:p.too_small,minimum:a.minSize.value,type:"set",inclusive:!0,exact:!1,message:a.minSize.message}),n.dirty()),a.maxSize!==null&&s.data.size>a.maxSize.value&&(g(s,{code:p.too_big,maximum:a.maxSize.value,type:"set",inclusive:!0,exact:!1,message:a.maxSize.message}),n.dirty());const o=this._def.valueType;function i(d){const h=new Set;for(const m of d){if(m.status==="aborted")return S;m.status==="dirty"&&n.dirty(),h.add(m.value)}return{status:n.value,value:h}}const l=[...s.data.values()].map((d,h)=>o._parse(new Z(s,d,s.path,h)));return s.common.async?Promise.all(l).then(d=>i(d)):i(l)}min(e,n){return new ve({...this._def,minSize:{value:e,message:y.toString(n)}})}max(e,n){return new ve({...this._def,maxSize:{value:e,message:y.toString(n)}})}size(e,n){return this.min(e,n).max(e,n)}nonempty(e){return this.min(1,e)}}ve.create=(t,e)=>new ve({valueType:t,minSize:null,maxSize:null,typeName:_.ZodSet,...$(e)});class vt extends z{get schema(){return this._def.getter()}_parse(e){const{ctx:n}=this._processInputParams(e);return this._def.getter()._parse({data:n.data,path:n.path,parent:n})}}vt.create=(t,e)=>new vt({getter:t,typeName:_.ZodLazy,...$(e)});class ke extends z{_parse(e){if(e.data!==this._def.value){const n=this._getOrReturnCtx(e);return g(n,{received:n.data,code:p.invalid_literal,expected:this._def.value}),S}return{status:"valid",value:e.data}}get value(){return this._def.value}}ke.create=(t,e)=>new ke({value:t,typeName:_.ZodLiteral,...$(e)});function At(t,e){return new se({values:t,typeName:_.ZodEnum,...$(e)})}class se extends z{_parse(e){if(typeof e.data!="string"){const n=this._getOrReturnCtx(e),s=this._def.values;return g(n,{expected:P.joinValues(s),received:n.parsedType,code:p.invalid_type}),S}if(this._cache||(this._cache=new Set(this._def.values)),!this._cache.has(e.data)){const n=this._getOrReturnCtx(e),s=this._def.values;return g(n,{received:n.data,code:p.invalid_enum_value,options:s}),S}return W(e.data)}get options(){return this._def.values}get enum(){const e={};for(const n of this._def.values)e[n]=n;return e}get Values(){const e={};for(const n of this._def.values)e[n]=n;return e}get Enum(){const e={};for(const n of this._def.values)e[n]=n;return e}extract(e,n=this._def){return se.create(e,{...this._def,...n})}exclude(e,n=this._def){return se.create(this.options.filter(s=>!e.includes(s)),{...this._def,...n})}}se.create=At;class kt extends z{_parse(e){const n=P.getValidEnumValues(this._def.values),s=this._getOrReturnCtx(e);if(s.parsedType!==w.string&&s.parsedType!==w.number){const a=P.objectValues(n);return g(s,{expected:P.joinValues(a),received:s.parsedType,code:p.invalid_type}),S}if(this._cache||(this._cache=new Set(P.getValidEnumValues(this._def.values))),!this._cache.has(e.data)){const a=P.objectValues(n);return g(s,{received:s.data,code:p.invalid_enum_value,options:a}),S}return W(e.data)}get enum(){return this._def.values}}kt.create=(t,e)=>new kt({values:t,typeName:_.ZodNativeEnum,...$(e)});class Le extends z{unwrap(){return this._def.type}_parse(e){const{ctx:n}=this._processInputParams(e);if(n.parsedType!==w.promise&&n.common.async===!1)return g(n,{code:p.invalid_type,expected:w.promise,received:n.parsedType}),S;const s=n.parsedType===w.promise?n.data:Promise.resolve(n.data);return W(s.then(a=>this._def.type.parseAsync(a,{path:n.path,errorMap:n.common.contextualErrorMap})))}}Le.create=(t,e)=>new Le({type:t,typeName:_.ZodPromise,...$(e)});class ae extends z{innerType(){return this._def.schema}sourceType(){return this._def.schema._def.typeName===_.ZodEffects?this._def.schema.sourceType():this._def.schema}_parse(e){const{status:n,ctx:s}=this._processInputParams(e),a=this._def.effect||null,o={addIssue:i=>{g(s,i),i.fatal?n.abort():n.dirty()},get path(){return s.path}};if(o.addIssue=o.addIssue.bind(o),a.type==="preprocess"){const i=a.transform(s.data,o);if(s.common.async)return Promise.resolve(i).then(async l=>{if(n.value==="aborted")return S;const d=await this._def.schema._parseAsync({data:l,path:s.path,parent:s});return d.status==="aborted"?S:d.status==="dirty"||n.value==="dirty"?fe(d.value):d});{if(n.value==="aborted")return S;const l=this._def.schema._parseSync({data:i,path:s.path,parent:s});return l.status==="aborted"?S:l.status==="dirty"||n.value==="dirty"?fe(l.value):l}}if(a.type==="refinement"){const i=l=>{const d=a.refinement(l,o);if(s.common.async)return Promise.resolve(d);if(d instanceof Promise)throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");return l};if(s.common.async===!1){const l=this._def.schema._parseSync({data:s.data,path:s.path,parent:s});return l.status==="aborted"?S:(l.status==="dirty"&&n.dirty(),i(l.value),{status:n.value,value:l.value})}else return this._def.schema._parseAsync({data:s.data,path:s.path,parent:s}).then(l=>l.status==="aborted"?S:(l.status==="dirty"&&n.dirty(),i(l.value).then(()=>({status:n.value,value:l.value}))))}if(a.type==="transform")if(s.common.async===!1){const i=this._def.schema._parseSync({data:s.data,path:s.path,parent:s});if(!he(i))return S;const l=a.transform(i.value,o);if(l instanceof Promise)throw new Error("Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.");return{status:n.value,value:l}}else return this._def.schema._parseAsync({data:s.data,path:s.path,parent:s}).then(i=>he(i)?Promise.resolve(a.transform(i.value,o)).then(l=>({status:n.value,value:l})):S);P.assertNever(a)}}ae.create=(t,e,n)=>new ae({schema:t,typeName:_.ZodEffects,effect:e,...$(n)});ae.createWithPreprocess=(t,e,n)=>new ae({schema:e,effect:{type:"preprocess",transform:t},typeName:_.ZodEffects,...$(n)});class U extends z{_parse(e){return this._getType(e)===w.undefined?W(void 0):this._def.innerType._parse(e)}unwrap(){return this._def.innerType}}U.create=(t,e)=>new U({innerType:t,typeName:_.ZodOptional,...$(e)});class oe extends z{_parse(e){return this._getType(e)===w.null?W(null):this._def.innerType._parse(e)}unwrap(){return this._def.innerType}}oe.create=(t,e)=>new oe({innerType:t,typeName:_.ZodNullable,...$(e)});class qe extends z{_parse(e){const{ctx:n}=this._processInputParams(e);let s=n.data;return n.parsedType===w.undefined&&(s=this._def.defaultValue()),this._def.innerType._parse({data:s,path:n.path,parent:n})}removeDefault(){return this._def.innerType}}qe.create=(t,e)=>new qe({innerType:t,typeName:_.ZodDefault,defaultValue:typeof e.default=="function"?e.default:()=>e.default,...$(e)});class Qe extends z{_parse(e){const{ctx:n}=this._processInputParams(e),s={...n,common:{...n.common,issues:[]}},a=this._def.innerType._parse({data:s.data,path:s.path,parent:{...s}});return Ae(a)?a.then(o=>({status:"valid",value:o.status==="valid"?o.value:this._def.catchValue({get error(){return new K(s.common.issues)},input:s.data})})):{status:"valid",value:a.status==="valid"?a.value:this._def.catchValue({get error(){return new K(s.common.issues)},input:s.data})}}removeCatch(){return this._def.innerType}}Qe.create=(t,e)=>new Qe({innerType:t,typeName:_.ZodCatch,catchValue:typeof e.catch=="function"?e.catch:()=>e.catch,...$(e)});class _t extends z{_parse(e){if(this._getType(e)!==w.nan){const s=this._getOrReturnCtx(e);return g(s,{code:p.invalid_type,expected:w.nan,received:s.parsedType}),S}return{status:"valid",value:e.data}}}_t.create=t=>new _t({typeName:_.ZodNaN,...$(t)});class Ll extends z{_parse(e){const{ctx:n}=this._processInputParams(e),s=n.data;return this._def.type._parse({data:s,path:n.path,parent:n})}unwrap(){return this._def.type}}class st extends z{_parse(e){const{status:n,ctx:s}=this._processInputParams(e);if(s.common.async)return(async()=>{const o=await this._def.in._parseAsync({data:s.data,path:s.path,parent:s});return o.status==="aborted"?S:o.status==="dirty"?(n.dirty(),fe(o.value)):this._def.out._parseAsync({data:o.value,path:s.path,parent:s})})();{const a=this._def.in._parseSync({data:s.data,path:s.path,parent:s});return a.status==="aborted"?S:a.status==="dirty"?(n.dirty(),{status:"dirty",value:a.value}):this._def.out._parseSync({data:a.value,path:s.path,parent:s})}}static create(e,n){return new st({in:e,out:n,typeName:_.ZodPipeline})}}class Xe extends z{_parse(e){const n=this._def.innerType._parse(e),s=a=>(he(a)&&(a.value=Object.freeze(a.value)),a);return Ae(n)?n.then(a=>s(a)):s(n)}unwrap(){return this._def.innerType}}Xe.create=(t,e)=>new Xe({innerType:t,typeName:_.ZodReadonly,...$(e)});var _;(function(t){t.ZodString="ZodString",t.ZodNumber="ZodNumber",t.ZodNaN="ZodNaN",t.ZodBigInt="ZodBigInt",t.ZodBoolean="ZodBoolean",t.ZodDate="ZodDate",t.ZodSymbol="ZodSymbol",t.ZodUndefined="ZodUndefined",t.ZodNull="ZodNull",t.ZodAny="ZodAny",t.ZodUnknown="ZodUnknown",t.ZodNever="ZodNever",t.ZodVoid="ZodVoid",t.ZodArray="ZodArray",t.ZodObject="ZodObject",t.ZodUnion="ZodUnion",t.ZodDiscriminatedUnion="ZodDiscriminatedUnion",t.ZodIntersection="ZodIntersection",t.ZodTuple="ZodTuple",t.ZodRecord="ZodRecord",t.ZodMap="ZodMap",t.ZodSet="ZodSet",t.ZodFunction="ZodFunction",t.ZodLazy="ZodLazy",t.ZodLiteral="ZodLiteral",t.ZodEnum="ZodEnum",t.ZodEffects="ZodEffects",t.ZodNativeEnum="ZodNativeEnum",t.ZodOptional="ZodOptional",t.ZodNullable="ZodNullable",t.ZodDefault="ZodDefault",t.ZodCatch="ZodCatch",t.ZodPromise="ZodPromise",t.ZodBranded="ZodBranded",t.ZodPipeline="ZodPipeline",t.ZodReadonly="ZodReadonly"})(_||(_={}));const b=F.create,r=ne.create,u=De.create,ql=Ke.create,_e=Je.create;Q.create;const k=B.create,c=C.create,at=we.create;Ee.create;const H=X.create,V=ye.create,I=ke.create,T=se.create;Le.create;U.create;oe.create;const et=r().positive(),Hl=r().min(0).max(1),Se=b().regex(/^[a-z0-9][a-z0-9-]*$/,"lowercase id with dashes"),Il=b().regex(/^#[0-9a-fA-F]{6}$/,"colour as #rrggbb"),Dt=c({id:Se,blocksMove:u(),blocksSight:u(),cover:Hl,noise:r().min(0).optional(),opensOnInteract:u().optional(),shootThrough:u().optional(),colour:Il}).strict(),Nl=c({schemaVersion:I(1),cellTypes:k(Dt).min(1)}).strict().superRefine((t,e)=>{const n=t.cellTypes.map(s=>s.id);n.forEach((s,a)=>{n.indexOf(s)!==a&&e.addIssue({code:"custom",path:["cellTypes",a,"id"],message:`duplicate cell type ${s}`})})}),Mt=c({name:b(),value:r().min(0),weight:et,category:b(),slotTags:k(b()).min(1),searchTimeSec:et.optional(),heat:r().min(0).optional()}).strict(),Wl=c({schemaVersion:I(1),items:V(Se,Mt)}).strict(),St=c({item:b(),weight:et}).strict(),Et=c({items:k(St).min(1),prizes:c({count:H([r().int().min(0),r().int().min(0)]).refine(t=>t[0]<=t[1],{message:"min above max"}),items:k(St).min(1)}).strict().optional()}).strict(),Gl=c({schemaVersion:I(1),lootTables:V(Se,Et)}).strict(),ze=H([r().int().min(0),r().int().min(0)]),Bl=["left","right","front","rear"],Fl=["left","right","up","down"],Lt=c({carType:Se,size:c({cols:r().int().positive(),rows:r().int().positive()}).strict(),legend:k(b()).min(1),cells:k(H([r().int().positive(),r().int().min(0)])),entryPoints:k(c({id:b(),side:T(Bl),cell:ze}).strict()),lootSlots:k(c({cell:ze,tags:k(b())}).strict()),guardSpawns:k(c({cell:ze,facing:T(Fl),patrol:b().optional()}).strict()),patrols:V(k(ze)),roofAccess:k(b()),corridor:u(),source:c({file:b(),hash:b()}).strict()}).strict().superRefine((t,e)=>{const n=t.cells.reduce((s,[a])=>s+a,0);n!==t.size.cols*t.size.rows&&e.addIssue({code:"custom",path:["cells"],message:`cells cover ${n}, car has ${t.size.cols*t.size.rows}`}),t.cells.some(([,s])=>s>=t.legend.length)&&e.addIssue({code:"custom",path:["cells"],message:"cell index outside the legend"})}),Zl=c({schemaVersion:I(1),generatedBy:b(),cars:V(Se,Lt)}).strict(),f=r().positive(),re=r().min(.25).max(3),R=r().min(0).max(1),ie=t=>H([t,t,t]),qt=c({schemaVersion:I(1),sim:c({tickRateHz:r().int().positive()}).strict(),logging:c({hashEverySec:f,events:k(b())}).strict(),player:c({speedTilesPerSec:f,crouch:c({speedScale:r().gt(0).max(1)}).strict()}).strict(),commit:c({rangeTiles:f,timerSec:r().min(0).nullable().optional(),closeRangeTiles:f.nullable().optional(),promptSwitch:u(),switchTimerSec:r().min(0).nullable().optional(),cancelInPlace:u(),switchRangeTiles:f,autoSwitch:u(),autoSwitchMarginTiles:f}).strict(),boarding:c({rangeTiles:f,speedToleranceTilesPerSec:f,meter:c({sweepPeriodSec:f,matchedSweepPeriodSec:f,zoneWidths:H([R,R])}).strict().refine(t=>t.zoneWidths[0]<=t.zoneWidths[1],{message:"perfect zone must not be wider than good zone",path:["zoneWidths"]}),failure:c({stunSec:r().min(0),damageFraction:R,horseSpeedScale:R}).strict(),landing:c({stumbleSec:r().min(0),stumbleSpeedScale:R,goodStumbleInTiles:r().min(0)}).strict(),targets:c({doors:u(),platforms:T(["none","caboose","train-end","all"]),sideLadders:u()}).strict(),ladderPerfectOnly:u(),doorPeek:c({enabled:u(),rangeTiles:f,coneHalfAngleDeg:r().gt(0).max(90),sightTiles:f,nearOpeningTiles:r().min(0)}).strict()}).strict(),health:c({max:f,scope:T(["day","run"])}).strict(),life:c({mode:T(["day","permadeath"]),trainsPerDay:r().int().min(0),days:r().int().min(0),tickets:k(c({id:b().regex(/^[a-z0-9][a-z0-9-]*$/,"lowercase id with dashes"),name:b().min(1),stamp:b().min(1),price:r().min(0)}).strict()),seedPerLife:u(),resumeOnReload:u()}).strict(),day:c({clock:u(),lengthSec:f,duskSec:r().min(0),nightGraceSec:r().min(0),nightLossShare:R,dawnHour:r().min(0).max(24),nightfallHour:r().min(0).max(30),campTimelapseSec:r().min(0),nightSkipSec:r().min(0),lastTrain:c({enabled:u(),lootMult:r().min(1),extraGuards:r().int().min(0),startHeat:r().min(0)}).strict()}).strict(),score:c({cashWeight:r().min(0),perRobbery:r().min(0),perDay:r().min(0)}).strict(),poster:c({show:u(),nameSet:T(["western"])}).strict(),collision:c({damageFraction:R,obstacleDamageFraction:R,scrapeDamageFraction:R,minImpactTilesPerSec:r().min(0),fullImpactTilesPerSec:r().min(0),offRunMinImpactTilesPerSec:r().min(0),cooldownSec:r().min(0),obstacleCanKill:u()}).strict().refine(t=>t.fullImpactTilesPerSec>=t.minImpactTilesPerSec,{message:"full impact must not be below min impact",path:["fullImpactTilesPerSec"]}),playtest:c({quickRetry:u(),quickRetryGapTiles:f,debugHeatStep:r().min(0),initialLifetimeEarned:r().int().min(0).nullable(),edgeGuards:u(),endDayKey:u(),startAboard:u()}).strict(),world:c({mode:T(["separate","continuous"])}).strict(),extraction:c({arrivalDelaySec:H([r().min(0),r().min(0)]).refine(([t,e])=>t<=e,{message:"min must not be above max"}),paceWindowSec:f,rewhistleCooldownSec:r().min(0),laneOffsetTiles:f,dropBackSec:r().min(0),alongsideRangeTiles:f,mountRangeTiles:f,doorReachTiles:f,meter:c({sweepPeriodSec:f,zoneWidths:H([R,R])}).strict().refine(t=>t.zoneWidths[0]<=t.zoneWidths[1],{message:"perfect zone must not be wider than good zone",path:["zoneWidths"]}),mountSpill:T(["random","heaviest","share"]),spillShare:R,stuckSec:f,passThroughBeyondTiles:r().min(0),goodMountStunSec:r().min(0),paceClockRangeTiles:f,paceResetTiles:f,mudSpeedScale:r().gt(0).max(1),unstick:T(["reroute","off"])}).strict(),mapGen:V(_e()).optional(),countdown:c({enabled:u(),startsAt:T(["commit","boarding"]),scale:f,graceSec:r().min(0),trainClock:T(["fixed-countdown","next-town"]),lineClock:T(["town","fixed"]).optional(),townClock:c({enabled:u(),from:T(["engine","last-car"]),minSec:r().min(0),near:T(["skip","refuse"])}).strict().optional()}).strict(),townLaw:c({enabled:u(),limitsBeforeTiles:r().min(0),limitsAfterTiles:r().min(0),yardTailTiles:r().min(0),yardSpeedTilesPerSec:f,easeTiles:r().min(0).optional(),walkTilesPerSec:f.optional(),outsideSeenSec:r().min(0).optional(),quietAfterSec:r().min(0).optional(),boardAt:k(R),boardAtByHeatBand:H([k(R),k(R),k(R)]),fromBackByHeatBand:H([r().int().min(0),r().int().min(0),r().int().min(0)]).optional(),pauseSec:r().min(0),catchEndsRun:u(),witness:c({heatShare:R}).strict(),promptOnlyInLimits:u()}).strict().optional(),heat:c({maxHeat:f,bandEdgeShares:H([R,R]).refine(([t,e])=>t<=e,{message:"band edges must not go down"}),sources:c({shotFired:r().min(0),alarmRaised:r().min(0),playerSpotted:r().min(0),actorKilled:r().min(0),lootTaken:r().min(0)}).strict(),lootHeatScale:r().min(0),boardingResistanceAt:r().min(0).nullable().optional()}).strict(),loot:c({densityScale:f,prizePlacement:T(["any","guarded"]),prize:c({searchTimeScale:f,searchNoiseTiles:r().min(0)}).strict()}).strict(),trains:V(b().regex(/^[a-z0-9][a-z0-9-]*$/,"lowercase id with dashes"),c({name:b(),route:b(),speedTilesPerSec:f,engine:b(),carType:b(),carCount:r().int().min(0),layouts:k(b()).min(1).optional(),caboose:b().optional(),cabooseShare:R.optional(),cabooseEarly:c({share:R,untilEarned:f}).strict().optional(),requireSideDoors:T(["both","one","off"]),maxSideDoorCars:r().int().min(0).optional(),countdown:c({baseSec:f}).strict(),loot:c({table:b(),density:R}).strict().optional(),guards:c({base:r().int().min(0).optional(),perCar:r().min(0).optional(),perWantedLevel:r().min(0).optional(),cabooseChance:R.optional(),rounds:c({share:r().min(0).max(1),reachCars:r().int().min(0),walkerChance:r().min(0).max(1)}).partial().strict().optional()}).strict().optional(),verbs:k(T(["search"]))}).strict()).refine(t=>Object.keys(t).length>0,{message:"at least one train"}),trainMix:c({mode:T(["map","all-mail","mixed","mostly-blank"]),mailTrain:b(),blankTrain:b(),trainCount:r().int().positive(),blankShare:R}).strict(),carry:c({limitEnabled:u(),slowdownEnabled:u(),maxWeight:f,maxItems:r().int().positive(),slowdownFromWeight:r().min(0),minSpeedScale:r().gt(0).max(1),prizeSpeedScale:r().gt(0).max(1)}).strict().refine(t=>t.slowdownFromWeight<=t.maxWeight,{message:"slowdown must start at or below the max",path:["slowdownFromWeight"]}),verbs:c({search:c({searchTimeSec:f,hiddenSearchTimeSec:f,timeScale:f,walkSpeedScale:R,cancelRangeTiles:f,reachTiles:f,hiddenLoot:u()}).strict(),throw:c({perRun:r().int().min(0),rangeTiles:f,noiseRadiusTiles:r().min(0),checkSec:r().min(0),overFurniture:u()}).strict()}).strict(),combat:c({enabled:u(),player:c({startHand:T(["rock","hands","revolver"]),rounds:r().int().positive(),spareRounds:r().int().min(0).nullable(),drawSec:r().min(0),shotGapSec:r().min(0),reloadSec:r().min(0),spreadDeg:r().min(0).max(90),runSpreadDeg:r().min(0).max(90)}).strict(),shot:c({speedTilesPerSec:f,rangeTiles:f,hearTiles:r().min(0),restOfTrain:c({remember:u(),respond:T(["none","suspicious","alert"])}).strict(),hitRadiusTiles:f}).strict(),guards:c({alertOnDrawnGun:u(),hitPoints:r().int().positive(),atHeatBand:r().int().min(0).max(2).nullable(),afterPlayerFires:u(),rangeTiles:f,aimSec:r().min(0),cooldownSec:r().min(0),damage:r().min(0),spreadDeg:r().min(0).max(90)}).strict()}).strict(),hud:c({showTrainNames:u(),showTownEta:u(),lootTotalSec:r().min(0),summaryDelaySec:r().min(0),lostLootSec:r().min(0),peekNextCar:c({enabled:u(),rangeTiles:r().min(0),coneMarginTiles:r().min(0),matchGuardSight:u()}).strict(),stretchBannerSec:r().min(0),stretchSigns:u(),stretchZoom:T(["off","cap","auto"]),stretchZoomOut:c({flats:re,broken:re,timber:re,river:re,mesa:re}).partial().catchall(re),stretchZoomEaseSec:r().min(0)}).strict(),camera:c({scoutZoomOnlyStill:u(),ridingMinZoom:f,stillTilesPerSec:r().min(0)}).strict(),audio:c({volume:r().min(0),tickVolume:r().min(0),tickEverySec:r().min(0),finalCountdownSec:r().min(0),finalTickEverySec:r().min(0)}).strict(),trainApproach:c({sound:u(),volume:r().min(0),rumbleVolume:r().min(0),whistleVolume:r().min(0),triggerTiles:f,whistle:u(),whistleTiles:k(r().min(0)),edgeGlow:c({enabled:u(),startTiles:f,far:c({scale:r().min(0),opacity:r().min(0),pulseHz:r().min(0)}).strict(),near:c({scale:r().min(0),opacity:r().min(0),pulseHz:r().min(0)}).strict()}).strict(),holdSec:r().min(0),onScreenVolume:r().min(0)}).strict(),cellTypes:k(Dt).min(1),items:V(Mt),lootTables:V(Et),carTemplates:V(Lt),wanted:c({maxLevel:r().int().min(0),guardBonus:k(r().int().min(0)).min(1),forceLevel:r().int().min(0).nullable().optional(),perThrowOff:r().int().min(0),lootBonusPerLevel:r().min(0),perHeatRoll:r().int().min(0),heatRollStacks:u(),decay:T(["none","per-day","per-quiet-day"]),decayPerDay:r().int().min(0),practiceMoves:u()}).strict().refine(t=>t.forceLevel==null||t.forceLevel<=t.maxLevel,{message:"forceLevel must not be above maxLevel",path:["forceLevel"]}),outcomePolicy:c({died:c({bankRunLoot:u(),wantedDelta:r().int(),bankLossFraction:R,heatRoll:u(),reset:k(T(["wantedLevel","bank","lifetimeEarned","upgrades"]))}).strict(),cancelled:c({bankRunLoot:u(),wantedDelta:r().int(),heatRoll:u()}).strict(),expired:c({bankRunLoot:u(),wantedDelta:r().int(),heatRoll:u()}).strict(),extracted:c({bankRunLoot:u(),wantedDelta:r().int(),heatRoll:u()}).strict(),cashedOut:c({bankRunLoot:u(),wantedDelta:r().int(),heatRoll:u()}).strict(),caught:c({bankRunLoot:u(),wantedDelta:r().int(),heatRoll:u()}).strict()}).strict(),bank:c({atCamp:u(),campHoldSec:r().min(0),campStopSpeedTilesPerSec:r().min(0),campLeaveTiles:f,campDistanceTiles:r().min(0),campDistancePerWantedTiles:r().min(0),coverDistanceScale:R,coverRadiusTiles:r().int().min(1),coverMinTiles:r().int().min(1),campGroundRadiusTiles:r().int().min(0),trainSightTiles:r().min(0),crashSpillShare:R,crashSpillMinImpactTilesPerSec:r().min(0),campStash:u(),campFee:r().min(0),campFeePerWanted:r().min(0),campFeeMaxShare:r().min(0).max(1),campHeals:u(),stageHome:u(),stageTownTiles:f}).strict(),cashOut:c({enabled:u(),closeDoors:u(),closeDoorsOnThrownOff:u(),shutDoorsEndRun:u(),doorsReopenSec:r().min(0)}).strict(),horse:c({maxSpeed:f,accel:f,brake:f,dragTilesPerSec2:f,cruiseTargetRateTilesPerSec2:f,slowZoneSpeedScale:r().gt(0).max(1),waterSpeedScale:r().gt(0).max(1),turnRateDegPerSec:f,steering:T(["screen","heading"]),throttleModel:T(["hold","coast","cruise"]),runOffSec:r().min(0),boost:c({enabled:u(),durationSec:f,topSpeedScale:r().min(1),cooldownSec:r().min(0),accelTilesPerSec2:f}).strict(),shy:c({enabled:u(),steer:u(),turnTicks:r().int().min(0),lookaheadSec:r().min(0),minLookTiles:r().min(0),safeSpeedTilesPerSec:r().min(0),brakeTilesPerSec2:f}).strict()}).strict(),outside:c({ledges:u(),platformDepthTiles:r().min(0).max(8),couplingGapTiles:r().min(0).max(8),gangwayWidthTiles:r().int().min(0),ledgeWidthTiles:r().min(0).max(4),seeThroughDoorways:u(),platformSpeedTilesPerSec:f,ledgeSpeedTilesPerSec:f,platformNoise:r().min(0),ledgeNoiseRadiusTiles:r().min(0),scrape:c({glanceTiles:r().min(0),knockOff:u(),closeDoors:u()}).strict(),roof:c({enabled:u(),ladderEnds:T(["both","front","rear"]),ladderCarShare:r().gt(0).max(1),ladderRow:r().int().min(0),ladderReachTiles:f,climbSec:r().min(0),sideLadder:c({end:T(["front","rear","either"]),fromEndTiles:at([r().min(.5),H([r().min(.5),r().min(.5)]).refine(([t,e])=>t<=e,{message:"minimum must not be above maximum"})]),perTrain:r().int().min(0)}).strict(),climbSafeShare:r().min(0).max(1),speedTilesPerSec:f,noise:c({walkRadiusTiles:r().min(0),runRadiusTiles:r().min(0),crouchRadiusTiles:r().min(0),landRadiusTiles:r().min(0),landSec:r().min(0)}).strict(),edgeSeenTiles:r().min(0),crouchEdgeSeenTiles:r().min(0),guardSightTiles:f,guardsClimb:u(),guardJump:c({enabled:u(),shortShare:r().min(0).max(1)}).strict(),dropStumbleSec:r().min(0),jump:c({airSec:f,pushTiles:r().min(0),liftTiles:r().min(0)}).strict(),fallAlert:c({enabled:u(),cars:r().int().min(0),checkSec:r().min(0),landedCar:u()}).strict(),slip:c({enabled:u(),thresholdTilesPerSec2:r().min(0),slideTilesPerSec:r().min(0),leanSec:r().min(0),cooldownSec:r().min(0),guards:u(),guardCatchSec:r().min(0)}).strict(),hatch:c({cars:T(["prize","all","none"]),share:r().min(0).max(1),climbSec:r().min(0),reachTiles:f}).strict()}).strict()}).strict(),ai:c({guardsEnabled:u().optional(),guardCatch:T(["heat-only","thrown-off"]),patrolSpeedTilesPerSec:f,patrolPauseSec:r().min(0),chaseSpeedTilesPerSec:f,turnRateDegPerSec:f,sight:c({rangeTiles:f,ledgeRangeTiles:f,coneHalfAngleDeg:r().gt(0).max(180),crouchCoverMin:r().min(0)}).strict(),noise:c({walkRadiusTiles:r().min(0),runRadiusTiles:r().min(0),crouchRadiusTiles:r().min(0),searchRadiusTiles:r().min(0),stumbleRadiusTiles:r().min(0),whistleRadiusTiles:r().min(0),whistleSec:r().min(0)}).strict(),alertAfterSec:r().min(0),calmSec:r().min(0),alertCalmSec:r().min(0),loseSightSec:r().min(0),catchRangeTiles:f,thrownOffLootShare:r().min(0).max(1),thrownOffDamageFraction:R,fellLootShare:r().min(0).max(1),roofFallLootShare:r().min(0).max(1),suspiciousStepOutside:u(),suspiciousApproach:u(),matchPlayerSpeed:c({outside:u(),inside:u(),scale:f}).strict(),heatGuards:c({enabled:u(),sightBonusTiles:ie(r().min(0)),calmBonusSec:ie(r().min(0)),searchBonusSec:ie(r().min(0)),hearingScale:ie(f),chaseBonusTilesPerSec:ie(r().min(0)),roundsBonusShare:ie(r().min(0))}).strict(),guardMemory:c({enabled:u(),sightBonusTiles:r().min(0),hearingScale:f}).strict(),search:c({enabled:u(),whenSuspicious:u(),distractions:u(),lookAroundSec:r().min(0),reachTimeoutSec:r().min(0),radiusTiles:r().min(0),maxSpots:r().int().min(0),peekSec:r().min(0),afterSearch:T(["stand","sweep"]),sweepTurnRateDegPerSec:r().min(0),sweepSec:r().min(0),speedTilesPerSec:f,places:c({doors:u(),gaps:u(),cover:u()}).strict()}).strict(),rounds:c({share:r().min(0).max(1),reachCars:r().int().min(0),walkerChance:r().min(0).max(1),pauseSec:r().min(0),walkerSpeedTilesPerSec:f}).strict(),talk:c({enabled:u(),rangeTiles:f,durationSec:r().min(0),cooldownSec:r().min(0),sightScale:r().min(0).max(1)}).strict()}).strict()}).strict(),tt=b().regex(/^[a-z0-9][a-z0-9-]*$/,"lowercase id with dashes"),Ul=c({schemaVersion:I(1),id:tt,group:b().regex(/^[a-zA-Z][a-zA-Z0-9]*$/,"camelCase group name"),label:b(),help:b().optional(),question:b(),patch:V(_e())}).strict(),Kl=c({schemaVersion:I(1),id:tt,extends:tt.optional(),variants:V(b()),mapVariants:V(V(b())).optional(),mapValues:V(V(_e())).optional(),values:V(_e()).optional()}).strict(),Tt=1e12,Be=t=>Math.round(t*Tt)/Tt,$t=Math.PI/180;function je(t,e){if(typeof t=="number")return e(t);if(Array.isArray(t)&&t.every(n=>typeof n=="number"))return t.map(e)}function Jl(t,e){const n=s=>{if(Array.isArray(s))return s.map(n);if(s===null||typeof s!="object")return s;const a={},o=s,i=(l,d)=>{if(Object.hasOwn(o,l))throw new Error(`derived key ${l} is also set in config`);a[l]=d};for(const[l,d]of Object.entries(o)){a[l]=n(d);let h;if(h=l.match(/^(.*)DegPerSec$/)){const m=je(d,v=>v*$t/e);typeof m=="number"&&(i(`${h[1]}CosPerTick`,Be(Math.cos(m))),i(`${h[1]}SinPerTick`,Be(Math.sin(m))))}else if(h=l.match(/^(.*)HalfAngleDeg$/)){const m=je(d,v=>Be(Math.cos(v*$t)));m!==void 0&&i(`${h[1]}Cos`,m)}else if(h=l.match(/^(.*)PerSec$/)){const m=je(d,v=>v/e);m!==void 0&&i(`${h[1]}PerTick`,m)}else if(h=l.match(/^(.*)Sec$/)){const m=je(d,v=>Math.round(v*e));m!==void 0&&i(`${h[1]}Ticks`,m)}}return a};return n(t)}function Ht(t){if(t!==null&&typeof t=="object"&&!Object.isFrozen(t)){Object.freeze(t);for(const e of Object.values(t))Ht(e)}return t}function Yl(t){var n;const e=new Set(t.cellTypes.map(s=>s.id));for(const[s,a]of Object.entries(t.carTemplates)){const o=a.legend.findIndex(i=>!e.has(i));if(o>=0)return{path:`carTemplates.${s}.legend.${o}`,message:`unknown cell type ${a.legend[o]}`}}for(const[s,a]of Object.entries(t.lootTables))for(const[o,i]of[["items",a.items],["prizes.items",((n=a.prizes)==null?void 0:n.items)??[]]]){const l=i.findIndex(d=>!t.items[d.item]);if(l>=0)return{path:`lootTables.${s}.${o}.${l}.item`,message:`unknown item ${i[l].item}`}}for(const[s,a]of Object.entries(t.trains)){const o=`trains.${s}`;if(!t.carTemplates[a.engine])return{path:`${o}.engine`,message:`unknown car template ${a.engine}`};if(a.caboose!==void 0&&!t.carTemplates[a.caboose])return{path:`${o}.caboose`,message:`unknown car template ${a.caboose}`};if(a.carCount>0&&!Object.values(t.carTemplates).some(i=>i.carType===a.carType))return{path:`${o}.carType`,message:`no car layout has carType ${a.carType}`};for(const[i,l]of(a.layouts??[]).entries()){const d=t.carTemplates[l];if(!d)return{path:`${o}.layouts.${i}`,message:`unknown car template ${l}`};if(d.carType!==a.carType)return{path:`${o}.layouts.${i}`,message:`${l} is a ${d.carType}, not a ${a.carType}`}}if(a.loot&&!t.lootTables[a.loot.table])return{path:`${o}.loot.table`,message:`unknown loot table ${a.loot.table}`}}for(const s of["mailTrain","blankTrain"])if(!t.trains[t.trainMix[s]])return{path:`trainMix.${s}`,message:`unknown train ${t.trainMix[s]}`};return null}const Ql=["open","slow","blocked","water","deep"],Xl=8,Ce=c({x:r(),y:r()}).strict(),le=k(r()),ec=["halt","village","town"],tc=["station","platform","water-tower","house","store","saloon","church","stable","shack","corral","windmill","cemetery","stock-pen","haystack","wagon"],nc=c({kind:T(tc),x:r(),y:r(),ux:r(),uy:r(),halfLength:r().positive(),halfWidth:r().positive(),heightTiles:r().positive()}).strict();function gk(t,e,n){const s=new Set;for(const a of t)for(const o of a.layout){if(o.kind==="platform")continue;const i=Math.abs(o.ux)*o.halfLength+Math.abs(o.uy)*o.halfWidth,l=Math.abs(o.uy)*o.halfLength+Math.abs(o.ux)*o.halfWidth;for(let d=Math.max(0,Math.floor(o.y-l));d<=Math.min(n-1,Math.floor(o.y+l));d++)for(let h=Math.max(0,Math.floor(o.x-i));h<=Math.min(e-1,Math.floor(o.x+i));h++){const m=h+.5-o.x,v=d+.5-o.y,O=m*o.ux+v*o.uy,A=-m*o.uy+v*o.ux;Math.abs(O)<=o.halfLength&&Math.abs(A)<=o.halfWidth&&s.add(d*e+h)}}return s}const sc=c({id:b(),closed:u(),smoothing:I("catmull-rom"),points:k(Ce).min(2),length:r().positive(),spacing:r().positive(),samples:c({x:le,y:le,s:le,tx:le,ty:le,speedScale:le}).strict().refine(t=>[t.y,t.s,t.tx,t.ty,t.speedScale].every(e=>e.length===t.x.length),{message:"sample columns differ in length"}),legs:k(c({segment:b(),start:r().min(0),length:r().positive(),from:b(),to:b()}).strict()).min(1).optional()}).strict(),bk=c({schemaVersion:I(1),id:b(),source:c({file:b(),hash:b()}).strict(),size:c({cols:r().int().positive(),rows:r().int().positive()}).strict(),zoneLegend:k(T(Ql)),zones:k(H([r().int().positive(),r().int().min(0)])).optional(),elevation:k(H([r().int().positive(),r().int().min(0).max(Xl)])).optional(),routes:k(sc).min(1),speedZones:k(c({x:r(),y:r(),w:r().positive(),h:r().positive(),speedScale:r().gt(0).max(1)}).strict()),trains:k(c({type:b(),route:b(),d:r().min(0)}).strict()).min(1).optional(),junctions:k(c({id:b(),x:r(),y:r(),tx:r(),ty:r()}).strict()).optional(),openLine:c({headwayTiles:r().positive(),headwaySpreadTiles:r().min(0).optional()}).strict().optional(),towns:k(c({id:b(),name:b(),size:T(ec),route:b(),d:r().min(0),x:r(),y:r(),side:at([I(1),I(-1)]),radiusTiles:r().min(0),end:T(["start","end"]).optional(),layout:k(nc),roads:k(k(c({x:r(),y:r()}).strict()).min(2)).optional()}).strict()).optional(),stretches:k(c({id:b(),name:b(),profile:b(),pace:T(["quiet","busy","big"]),route:b(),d0:r(),d1:r(),x0:r(),x1:r(),sign:Ce}).strict()).optional(),markers:c({playerSpawn:Ce}).catchall(Ce),generated:c({generator:b(),version:b(),seed:b(),settings:V(_e()),chunkTiles:r().int().positive()}).strict().optional()}).strict().superRefine((t,e)=>{var a,o,i,l,d,h;t.zones||(t.generated||e.addIssue({code:"custom",path:["zones"],message:"zones are required on a map that is not generated"}),t.elevation&&e.addIssue({code:"custom",path:["elevation"],message:"elevation without zones"}));const n=((a=t.zones)==null?void 0:a.reduce((m,[v])=>m+v,0))??t.size.cols*t.size.rows;n!==t.size.cols*t.size.rows&&e.addIssue({code:"custom",path:["zones"],message:`zones cover ${n} tiles, map has ${t.size.cols*t.size.rows}`}),(o=t.zones)!=null&&o.some(([,m])=>m>=t.zoneLegend.length)&&e.addIssue({code:"custom",path:["zones"],message:"zone index outside the legend"});const s=(i=t.elevation)==null?void 0:i.reduce((m,[v])=>m+v,0);s!==void 0&&s!==t.size.cols*t.size.rows&&e.addIssue({code:"custom",path:["elevation"],message:`elevation covers ${s} tiles, map has ${t.size.cols*t.size.rows}`}),(l=t.towns)==null||l.forEach((m,v)=>{t.routes.some(O=>O.id===m.route)||e.addIssue({code:"custom",path:["towns",v,"route"],message:`no route ${m.route}`})}),t.openLine&&t.routes.some(m=>m.closed)&&e.addIssue({code:"custom",path:["openLine"],message:"openLine needs every route open"}),(d=t.trains)==null||d.forEach((m,v)=>{t.routes.some(O=>O.id===m.route)||e.addIssue({code:"custom",path:["trains",v,"route"],message:`no route ${m.route}`})});for(const[m,v]of t.routes.entries())(h=v.legs)==null||h.forEach((O,A)=>{var q;for(const M of[O.from,O.to])(q=t.junctions)!=null&&q.some(E=>E.id===M)||e.addIssue({code:"custom",path:["routes",m,"legs",A],message:`no junction ${M}`})})});function wk(t){const e=[],n=new Set;for(const s of t.routes){const{x:a,y:o,s:i,tx:l,ty:d}=s.samples;if(!s.legs){e.push({id:s.id,closed:s.closed,x:[...a],y:[...o],tx:[...l],ty:[...d]});continue}for(const h of s.legs){if(n.has(h.segment))continue;n.add(h.segment);const m={id:h.segment,closed:!1,x:[],y:[],tx:[],ty:[]},v=[];for(let O=0;O<i.length;O++)i[O]>=h.start-1e-6&&i[O]<h.start+h.length-1e-6&&v.push(O);v.push((v[v.length-1]+1)%i.length);for(const O of v)m.x.push(a[O]),m.y.push(o[O]),m.tx.push(l[O]),m.ty.push(d[O]);e.push(m)}}return e}const yk=64;function It(t,e,n){const{cols:s,rows:a}=t.size,o=e.tiles,i=new Uint8Array(s*a);for(let l=0;l*o<a;l++)for(let d=0;d*o<s;d++){const h=n(e.chunk(d,l)),m=Math.min(o,s-d*o);for(let v=0;v<o&&l*o+v<a;v++)i.set(h.subarray(v*o,v*o+m),(l*o+v)*s+d*o)}return i}function vk(t){if(!t.zones){if(!t.terrain)throw new Error("map has neither zones nor chunks");return It(t,t.terrain,s=>s.zones)}const e=new Uint8Array(t.size.cols*t.size.rows);let n=0;for(const[s,a]of t.zones)e.fill(a,n,n+s),n+=s;return e}function kk(t){if(!t.zones&&t.terrain)return It(t,t.terrain,s=>s.heights);const e=new Uint8Array(t.size.cols*t.size.rows);let n=0;for(const[s,a]of t.elevation??[])e.fill(a,n,n+s),n+=s;return e}const ac=["tree","pine","bush","flowers"],_k=new Set(["tree","pine"]),Fe=k(r()),oc={x:r(),y:r(),w:r().positive(),h:r().positive()},Sk=c({schemaVersion:I(1),map:b(),source:c({file:b(),hash:b()}).strict(),kindLegend:k(T(ac)),items:c({kind:k(r().int().min(0)),x:Fe,y:Fe,size:Fe}).strict().refine(t=>[t.x,t.y,t.size].every(e=>e.length===t.kind.length),{message:"item columns differ in length"}),bridges:k(c({...oc,along:T(["x","y"])}).strict())}).strict(),x=r().positive(),D=r().min(0).max(1),j=t=>H([t,t]).refine(([e,n])=>e<=n,{message:"range min is above max"}),rc=["balanced","forest","rocks","mesas","water","mud"],Nt=["quiet","busy","big"],ce=r().min(-.5).max(.5),Pe=t=>j(r().int().min(0).max(t)),ic=c({weight:r().min(0),pace:T(Nt),names:k(b().min(1)).min(1),shift:c({mud:ce,rocks:ce,forest:ce,lakes:ce,mesas:ce,hills:ce}).strict(),rivers:Pe(4),riverBeside:D,cuts:Pe(3),besideTrack:Pe(4),ridges:Pe(6)}).strict(),lc=c({schemaVersion:I(1),size:c({cols:r().int().min(160).max(1200),rows:r().int().min(120).max(1200)}).strict(),edgeTiles:r().int().min(0),track:c({controlPoints:r().int().min(8).max(200),harmonics:j(r().int().min(2).max(12)),curviness:D,maxDent:r().min(0).max(.95),marginTiles:x,minRadiusTiles:x,selfGapTiles:x}).strict(),corridor:c({carClearTiles:x,laneTiles:x,stretchTiles:j(x),bothOpenChance:D,switchGapTiles:x,stripChance:D,stripWidthTiles:j(x)}).strict(),mud:c({scaleTiles:x,threshold:D}).strict(),rocks:c({scaleTiles:x,threshold:D}).strict(),forest:c({scaleTiles:x,threshold:D,treesPerTile:x,pineShare:D}).strict(),lakes:c({scaleTiles:x,threshold:D,deepThreshold:D,trackGapTiles:x}).strict(),rivers:c({count:j(r().int().min(0).max(6)),widthTiles:j(r().min(2).max(14)),lengthTiles:j(x),meander:r().min(0).max(.3),straightTiles:x,trackGapTiles:x,spacingTiles:x,fordSpacingTiles:j(x),fordWidthTiles:x}).strict(),mesas:c({scaleTiles:x,threshold:D,trackGapTiles:x,ridges:j(r().int().min(0).max(12)),ridgeLengthTiles:j(x),ridgeWidthTiles:j(x),besideTrack:j(r().int().min(0).max(8)),besideGapTiles:j(x),cuts:j(r().int().min(0).max(4)),cutLengthTiles:j(x),cutDepthTiles:j(x),cutGapTiles:r().min(7),topLevels:j(r().int().min(2).max(8))}).strict(),mix:c({themes:k(T(rc)).min(1),boost:r().min(0).max(.5),damp:r().min(0).max(.5),busyness:j(r().min(-.3).max(.3))}).strict(),hills:c({scaleTiles:x,threshold:D,maxLevel:r().int().min(0).max(8),trackGapTiles:x,tilesPerLevel:x}).strict(),ground:c({bushesPerTile:r().min(0),flowersPerTile:r().min(0),scaleTiles:x}).strict(),spawnDistanceTiles:x,line:c({lengthTiles:r().int().min(600).max(2e4),widthTiles:r().int().min(200).max(1200),leadInTiles:x,pieceTiles:j(r().min(40)),stepTiles:r().min(4).max(60),maxHeadingDeg:r().min(0).max(120),selfGapTiles:r().min(10),direction:T(["east","west"]),curviness:D,swingChance:D,swingDeg:r().min(0).max(90),bendShare:j(r().min(.05).max(1)),centrePull:D,marginTiles:x,minRadiusTiles:x,featureTilesPerLoop:x,trainHeadwayTiles:r().min(100),trainHeadwaySpreadTiles:r().min(0),spawnAlong:j(D),stretches:c({enabled:u(),lengthTiles:j(r().min(100)),blendTiles:r().min(0).max(300),firstPace:T([...Nt,""]),quietAfterBig:u(),townApproach:c({profile:b(),lengthTiles:j(r().min(100)),gapTiles:j(r().min(0))}).strict(),namePrefixes:k(b().min(1)).min(1),riverBesideGapTiles:j(r().min(12)),riverBesideFordTiles:j(r().min(10)),riverBesideWidthTiles:j(r().min(2).max(10)),profiles:V(b().regex(/^[a-z][a-z0-9-]*$/),ic).refine(t=>Object.keys(t).length>=2,{message:"needs at least two profiles"})}).strict(),towns:c({count:j(r().int().min(0).max(4)),along:j(D),minGapTiles:x,clearingRadiusTiles:r().min(4).max(60),gapTiles:r().min(4),sizeWeights:c({halt:r().min(0),village:r().min(0),town:r().min(0)}).strict().refine(t=>t.halt+t.village+t.town>0,"one size needs a weight above 0"),endTowns:u(),solidBuildings:u().optional(),outskirts:c({lots:j(r().int().min(0).max(12)),alongTiles:j(r()),outTiles:j(r().min(0)),lotRadiusTiles:r().min(3).max(20),farSideShare:D}).strict().optional()}).strict()}).strict()}).strict();class cc extends Error{constructor(e,n){super(`mapGen.${e}: ${n}`),this.path=e,this.name="MapGenError"}}const xt=t=>t!==null&&typeof t=="object"&&!Array.isArray(t);function Wt(t,e){if(!xt(e)||!xt(t))return e;const n={...t};for(const[s,a]of Object.entries(e))n[s]=s in n?Wt(n[s],a):a;return n}function Tk(t,e){const n=lc.safeParse(e?Wt(t,e):t);if(n.success)return n.data;const s=n.error.issues[0];throw new cc(s.path.join(".")||"(root)",s.message)}const He=b().regex(/^[a-z0-9][a-z0-9-]*$/,"lowercase id with dashes"),dc={outcomes:"How runs ended",length:"Average run length",lootCarried:"Average loot carried at the end",banked:"Average loot banked",lootLeft:"Average loot left on the train",lootLost:"Average loot lost on the way (thrown off, falls, spills)",wanted:"Average wanted level at the start and after the outcome",timeLeft:"Average countdown left",heat:"Average heat at the end",heatRoll:"Heat roll at the end (M6b): average chance of +wanted and how many hit",aboard:"Share of runs that got aboard",toBoard:"Median seconds from commit to aboard",jumps:"Average jumps and perfect / good / fail",damage:"Average damage taken",whistles:"Average whistles",spotted:"Average times a guard spotted you",thrownOff:"Average times a guard threw you off",mounts:"Average mount jumps and perfect / good / fail",combat:"Combat test: average shots you fired / guards knocked out / shots that hit you"},hc=T(Object.keys(dc)),uc=V(at([b(),r(),u(),ql()])),Gt={preset:He.optional(),variants:V(He).optional(),set:uc.optional(),map:b().regex(/^[a-z0-9-]+$/).optional()},mc=c({id:He,name:b().min(1).max(40),...Gt}).strict(),Bt=c(Gt).strict(),ot=c({schemaVersion:I(1),id:He,title:b().min(1).max(80),question:b().min(1).max(400),pr:r().int().positive().optional(),base:Bt.optional(),setups:k(mc).min(2).max(4),numbers:k(hc).min(1).max(6),status:T(["open","done"]).optional(),conclusion:b().max(400).optional()}).strict().superRefine((t,e)=>{const n=new Set;t.setups.forEach((s,a)=>{n.has(s.id)&&e.addIssue({code:"custom",path:["setups",a,"id"],message:`duplicate setup id ${s.id}`}),n.add(s.id)})}),pc="alpha-default";function fc(t,e){const n=e.map??(t==null?void 0:t.map);return{preset:e.preset??(t==null?void 0:t.preset)??pc,variants:{...t==null?void 0:t.variants,...e.variants},set:{...t==null?void 0:t.set,...e.set},...n?{map:n}:{}}}function gc(t){return Object.entries(t).map(([e,n])=>`${e}=${typeof n=="string"?n:JSON.stringify(n)}`)}function Ft(t){let e=qt,n=!1;const s=()=>{for(;;)if(e instanceof ae)e=e._def.schema;else if(e instanceof U||e instanceof qe)e=e._def.innerType;else if(e instanceof oe)n=!0,e=e._def.innerType;else return};for(const o of t.split("."))if(s(),e instanceof C){const i=e.shape[o];if(!i)return null;e=i}else if(e instanceof ye)e=e._def.valueType;else return null;s();const a=n?{nullable:n}:{};if(e instanceof ne){const o={kind:e.isInt?"integer":"number",...a};return e.minValue!==null&&(o.min=e.minValue),e.maxValue!==null&&(o.max=e.maxValue),o}if(e instanceof De)return{kind:"boolean",...a};if(e instanceof se)return{kind:"choice",options:[...e.options],...a};if(e instanceof ke)return{kind:"choice",options:[String(e.value)],...a};if(e instanceof we){const o=e.options.filter(i=>i instanceof ke).map(i=>String(i.value));if(o.length===e.options.length)return{kind:"choice",options:o,...a}}return e instanceof F?{kind:"text",...a}:e instanceof B||e instanceof X?{kind:"list",...a}:{kind:"other",...a}}function bc(t){if(!t)return"not a setting";const e=t.nullable?" (or null)":"";switch(t.kind){case"number":case"integer":{const n=t.kind==="integer"?"whole number":"number";return t.min!==void 0&&t.max!==void 0?`${n} ${t.min} to ${t.max}${e}`:t.min!==void 0?`${n}, at least ${t.min}${e}`:t.max!==void 0?`${n}, at most ${t.max}${e}`:n+e}case"boolean":return`true or false${e}`;case"choice":return`one of: ${t.options.join(", ")}${e}`;case"text":return`text${e}`;case"list":return"a list (can't be set with ?set=)";default:return`a value${e}`}}function wc(t){const e=new Map,n=t.indexOf("export const GameSchema = z.object({");if(n<0)return e;const s=t.slice(n).split(`
`).slice(1),a=[];let o=null,i=!1;for(const l of s){if(/^\}\)/.test(l))break;const d=l.trim();if(i||d.startsWith("/**")){const M=d.replace(/^\/\*\*/,"").replace(/\*\/$/,"").replace(/^\*\s?/,"").trim();i||(o=[]),M&&o.push(M),i=!d.endsWith("*/");continue}const h=/^(\s*)['"]?([\w-]+)['"]?\s*:/.exec(l);if(!h){d&&!d.startsWith("//")&&(o=null);continue}const m=h[1].length;for(;a.length&&a[a.length-1].indent>=m;)a.pop();const v=h[2],O=[...a.map(M=>M.key),v].join(".");o!=null&&o.length&&e.set(O,o.join(" ")),o=null;const A=(l.match(/[({]/g)??[]).length,q=(l.match(/[)}]/g)??[]).length;A>q&&a.push({key:/z\.record\(/.test(l)?`${v}.*`:v,indent:m})}return e}const yc=["heat.heatDrainFactor","heat.sources.timeAboardPerSec"],vc={"no-time-aboard-heat":"alpha-default"};function kc(t){const e=[],n=(s,a)=>{if(!ue(s))return s;const o={};for(const[i,l]of Object.entries(s)){const d=a?`${a}.${i}`:i;if(yc.includes(d)){e.push(d);continue}o[i]=n(l,d)}return o};return{tree:n(t,""),dropped:e}}class G extends Error{constructor(e,n,s){super(`${e}${n?` at ${n}`:""}: ${s}`),this.file=e,this.path=n,this.name="ConfigError"}}function te(t,e){const n=t.safeParse(e.data);if(n.success)return n.data;const s=n.error.issues[0];throw new G(e.file,s.path.join("."),s.message)}const ue=t=>t!==null&&typeof t=="object"&&!Array.isArray(t);function Y(t,e){if(!ue(e)||!ue(t))return e;const n={...t};for(const[s,a]of Object.entries(e))a===null?delete n[s]:n[s]=s in n?Y(n[s],a):a;return n}function Zt(t,e=""){return ue(t)?Object.entries(t).flatMap(([n,s])=>Zt(s,e?`${e}.${n}`:n)):[e]}function _c(t){const e=new Map,n=new Map;for(const i of t.variants){const l=te(Ul,i),d=`${l.group}:${l.id}`;if(e.has(d))throw new G(i.file,"id",`duplicate variant ${d}`);e.set(d,{...l,file:i.file}),n.set(l.group,[...n.get(l.group)??[],l.id])}const s=new Map;for(const i of t.presets){const l=te(Kl,i);if(s.has(l.id))throw new G(i.file,"id",`duplicate preset ${l.id}`);s.set(l.id,{...l,file:i.file});for(const[d,h]of Object.entries(l.mapVariants??{}))for(const[m,v]of Object.entries(h))if(!e.has(`${m}:${v}`))throw new G(i.file,`mapVariants.${d}.${m}`,`unknown variant ${m}:${v}`)}const a=t.catalogs,o={cellTypes:te(Nl,a.cellTypes).cellTypes,items:te(Wl,a.items).items,lootTables:te(Gl,a.lootTables).lootTables,carTemplates:te(Zl,a.carTemplates).cars};return{base:t.base,catalogs:o,variants:e,groups:n,presets:s}}function Sc(t,e){const n=[];for(let l=e,d="presets";l!==void 0;){const h=t.presets.get(l);if(!h)throw new G(d,n.length?"extends":"",`unknown preset ${l}`);if(n.includes(h))throw new G(h.file,"extends",`preset ${h.id} extends itself through ${n.map(m=>m.id).join(" -> ")}`);n.push(h),d=h.file,l=h.extends}let s={},a={},o={};const i={};for(const l of n.reverse()){s={...s,...l.variants},o=Object.fromEntries(Object.entries(o).map(([d,h])=>[d,Object.fromEntries(Object.entries(h).filter(([m])=>!(m in l.variants)))]));for(const[d,h]of Object.entries(l.mapVariants??{}))o[d]={...o[d],...h};for(const[d,h]of Object.entries(l.mapValues??{}))i[d]=Y(i[d]??{},h);l.values&&(a=Y(a,l.values))}return{preset:n[n.length-1],variants:s,mapVariants:o,mapValues:i,values:a}}function Tc(t){const e={};for(const n of t){const s=n.indexOf("="),a=(s<0?n:n.slice(0,s)).trim();if(!a)continue;const o=s<0?"":n.slice(s+1);let i;try{i=JSON.parse(o)}catch{i=o}let l=e;const d=a.split(".");d.some(h=>h==="__proto__"||h==="constructor"||h==="prototype"||h==="")||(d.slice(0,-1).forEach(h=>{l=ue(l[h])?l[h]:l[h]={}}),l[d[d.length-1]]=i)}return e}function rt(t,e=""){return Object.entries(t).flatMap(([n,s])=>{const a=e?`${e}.${n}`:n;return ue(s)?rt(s,a):[`${a}=${JSON.stringify(s)}`]})}function Ne(t,e){const n=[];let s=e.preset;const a=vc[s];a&&!t.presets.has(s)&&(n.push(`preset ${s} was removed; using ${a}`),s=a);const o=Sc(t,s),i=o.preset,l={...o.variants,...e.map?o.mapVariants[e.map]:void 0,...e.variants};for(const E of t.groups.keys())if(!(E in l))throw new G(i.file,`variants.${E}`,`no variant chosen for group ${E}`);let d=Y(t.base.data,t.catalogs);const h=new Map;for(const E of Object.keys(l).sort()){const ct=l[E],$e=t.variants.get(`${E}:${ct}`);if(!$e)throw new G(i.file,`variants.${E}`,`unknown variant ${E}:${ct}`);for(const We of Zt($e.patch)){const dt=h.get(We);if(dt)throw new G($e.file,`patch.${We}`,`also patched by group ${dt}`);h.set(We,E)}d=Y(d,$e.patch)}d=Y(d,o.values),e.map&&o.mapValues[e.map]&&(d=Y(d,o.mapValues[e.map]));const{tree:m,dropped:v}=kc(e.overrides??{});for(const E of v)n.push(`${E} was removed from the config and is ignored`);d=Y(d,m);const O=`${t.base.file} merged with preset ${i.id}`,A=te(qt,{file:O,data:d}),q=Yl(A);if(q)throw new G(O,q.path,q.message);let M;try{M=Jl(A,A.sim.tickRateHz)}catch(E){throw new G(t.base.file,"",E.message)}return Ht(M),{values:M,hash:ul(M),preset:i.id,variants:l,overrides:m,warnings:n}}const $c="modulepreload",xc=function(t,e){return new URL(t,e).href},zt={},jt=function(e,n,s){let a=Promise.resolve();if(n&&n.length>0){const i=document.getElementsByTagName("link"),l=document.querySelector("meta[property=csp-nonce]"),d=(l==null?void 0:l.nonce)||(l==null?void 0:l.getAttribute("nonce"));a=Promise.allSettled(n.map(h=>{if(h=xc(h,s),h in zt)return;zt[h]=!0;const m=h.endsWith(".css"),v=m?'[rel="stylesheet"]':"";if(!!s)for(let q=i.length-1;q>=0;q--){const M=i[q];if(M.href===h&&(!m||M.rel==="stylesheet"))return}else if(document.querySelector(`link[href="${h}"]${v}`))return;const A=document.createElement("link");if(A.rel=m?"stylesheet":$c,m||(A.as="script"),A.crossOrigin="",A.href=h,d&&A.setAttribute("nonce",d),document.head.appendChild(A),m)return new Promise((q,M)=>{A.addEventListener("load",q),A.addEventListener("error",()=>M(new Error(`Unable to preload CSS for ${h}`)))})}))}function o(i){const l=new Event("vite:preloadError",{cancelable:!0});if(l.payload=i,window.dispatchEvent(l),!l.defaultPrevented)throw i}return a.then(i=>{for(const l of i||[])l.status==="rejected"&&o(l.reason);return e().catch(o)})},zc="0.2.5",Pt={version:zc},Rt="pr109".trim(),$k=Rt?`${Pt.version}-${Rt}`:Pt.version,jc="train-robber-logs",Pc=20,Rc=1e3,Oc=500;function Te(t){return new Promise((e,n)=>{t.onsuccess=()=>e(t.result),t.onerror=()=>n(t.error)})}function Ve(t){return new Promise((e,n)=>{t.oncomplete=()=>e(),t.onerror=t.onabort=()=>n(t.error)})}function Cc(){const t=indexedDB.open(jc,2);return t.onupgradeneeded=e=>{const n=t.result;e.oldVersion<1&&(n.createObjectStore("sessions",{keyPath:"id"}),n.createObjectStore("lines",{autoIncrement:!0}).createIndex("bySession",["session","log"])),e.oldVersion<2&&n.createObjectStore("runs",{keyPath:"id"})},Te(t)}async function Vc(t,e,n){const s=await Te(t.transaction("lines","readonly").objectStore("lines").index("bySession").getAll([e,n]));return s.length?s.map(a=>a.line).join(`
`)+`
`:""}async function xk(t){return await Te(t.transaction("runs","readonly").objectStore("runs").getAll())}async function zk(t){return await Te(t.transaction("sessions","readonly").objectStore("sessions").getAll())}class Ut{constructor(e,n){xe(this,"buffer",[]);xe(this,"timer",null);xe(this,"writing",Promise.resolve());this.db=e,this.session=n}static async open(e,n){const s=await Cc(),a=s.transaction("sessions","readwrite");return a.objectStore("sessions").put({id:e,startedAt:n}),await Ve(a),await Ac(s),new Ut(s,e)}writer(e){return n=>{this.buffer.push({session:this.session,log:e,line:n}),this.buffer.length>=Oc?this.flush():this.timer??(this.timer=setTimeout(()=>void this.flush(),Rc))}}flush(){this.timer&&(clearTimeout(this.timer),this.timer=null);const e=this.buffer;return this.buffer=[],e.length===0?this.writing:(this.writing=this.writing.then(()=>{const n=this.db.transaction("lines","readwrite"),s=n.objectStore("lines");for(const a of e)s.add(a);return Ve(n)}).catch(n=>console.warn("log sink write failed",n)),this.writing)}async read(e){return await this.flush(),Vc(this.db,this.session,e)}saveRun(e){const n=this.db.transaction("runs","readwrite");n.objectStore("runs").put(e),Ve(n).catch(s=>console.warn("run summary write failed",s))}}async function Ac(t){const n=(await Te(t.transaction("sessions","readonly").objectStore("sessions").getAll())).sort((o,i)=>i.startedAt.localeCompare(o.startedAt)).slice(Pc);if(n.length===0)return;const s=t.transaction(["sessions","lines"],"readwrite"),a=s.objectStore("lines").index("bySession");for(const o of n){s.objectStore("sessions").delete(o.id);for(const i of["commands","events"])a.openKeyCursor(IDBKeyRange.only([o.id,i])).onsuccess=function(){const l=this.result;l&&(s.objectStore("lines").delete(l.primaryKey),l.continue())}}await Ve(s)}function jk(t,e,n="text/plain"){const s=document.createElement("a");s.href=URL.createObjectURL(new Blob([e],{type:n})),s.download=t,s.click(),setTimeout(()=>URL.revokeObjectURL(s.href),0)}const Kt=1,Jt="time-and-damage",Yt="boardingFailure",Qt="Time and damage",Xt="A failed jump costs time and some health.",en="Should a failed jump cost health as well as time?",tn={},Dc={schemaVersion:Kt,id:Jt,group:Yt,label:Qt,help:Xt,question:en,patch:tn},Mc=Object.freeze(Object.defineProperty({__proto__:null,default:Dc,group:Yt,help:Xt,id:Jt,label:Qt,patch:tn,question:en,schemaVersion:Kt},Symbol.toStringTag,{value:"Module"})),nn=1,sn="time-only",an="boardingFailure",on="Time only",rn="A failed jump costs time only, no health.",ln="Should a failed jump cost health as well as time?",cn={boarding:{failure:{damageFraction:0}}},Ec={schemaVersion:nn,id:sn,group:an,label:on,help:rn,question:ln,patch:cn},Lc=Object.freeze(Object.defineProperty({__proto__:null,default:Ec,group:an,help:rn,id:sn,label:on,patch:cn,question:ln,schemaVersion:nn},Symbol.toStringTag,{value:"Module"})),dn=1,hn="off",un="collisionDamage",mn="Crashes only stop you",pn="Hitting the train or a rock stops you but does no damage.",fn="Should running into the train or a rock cost health?",gn={collision:{damageFraction:0,obstacleDamageFraction:0,scrapeDamageFraction:0}},qc={schemaVersion:dn,id:hn,group:un,label:mn,help:pn,question:fn,patch:gn},Hc=Object.freeze(Object.defineProperty({__proto__:null,default:qc,group:un,help:pn,id:hn,label:mn,patch:gn,question:fn,schemaVersion:dn},Symbol.toStringTag,{value:"Module"})),bn=1,wn="on",yn="collisionDamage",vn="Crashes hurt",kn="Scrapes cost a little health; crashes cost more the faster you hit.",_n="Should running into the train or a rock cost health?",Sn={},Ic={schemaVersion:bn,id:wn,group:yn,label:vn,help:kn,question:_n,patch:Sn},Nc=Object.freeze(Object.defineProperty({__proto__:null,default:Ic,group:yn,help:kn,id:wn,label:vn,patch:Sn,question:_n,schemaVersion:bn},Symbol.toStringTag,{value:"Module"})),Tn=1,$n="heat-only",xn="guardCatch",zn="Guards only raise heat",jn="Alert guards raise heat but never touch you.",Pn="What should an alert guard do before there is combat?",Rn={},Wc={schemaVersion:Tn,id:$n,group:xn,label:zn,help:jn,question:Pn,patch:Rn},Gc=Object.freeze(Object.defineProperty({__proto__:null,default:Wc,group:xn,help:jn,id:$n,label:zn,patch:Rn,question:Pn,schemaVersion:Tn},Symbol.toStringTag,{value:"Module"})),On=1,Cn="thrown-off",Vn="guardCatch",An="Alert guards chase and throw you off",Dn="Alert guards chase you and throw you off the train, taking some of your loot.",Mn="What should an alert guard do before there is combat?",En={ai:{guardCatch:"thrown-off"}},Bc={schemaVersion:On,id:Cn,group:Vn,label:An,help:Dn,question:Mn,patch:En},Fc=Object.freeze(Object.defineProperty({__proto__:null,default:Bc,group:Vn,help:Dn,id:Cn,label:An,patch:En,question:Mn,schemaVersion:On},Symbol.toStringTag,{value:"Module"})),Ln=1,qn="none",Hn="guards",In="No guards",Nn="No train has guards, whatever the preset or wanted level says: for testing boarding, looting and the outside of the train on its own.",Wn="Test the train without guards?",Gn={ai:{guardsEnabled:!1}},Zc={schemaVersion:Ln,id:qn,group:Hn,label:In,help:Nn,question:Wn,patch:Gn},Uc=Object.freeze(Object.defineProperty({__proto__:null,default:Zc,group:Hn,help:Nn,id:qn,label:In,patch:Gn,question:Wn,schemaVersion:Ln},Symbol.toStringTag,{value:"Module"})),Bn=1,Fn="on",Zn="guards",Un="Guards aboard",Kn="Trains carry their guards as configured.",Jn="Test the train without guards?",Yn={},Kc={schemaVersion:Bn,id:Fn,group:Zn,label:Un,help:Kn,question:Jn,patch:Yn},Jc=Object.freeze(Object.defineProperty({__proto__:null,default:Kc,group:Zn,help:Kn,id:Fn,label:Un,patch:Yn,question:Jn,schemaVersion:Bn},Symbol.toStringTag,{value:"Module"})),Qn=1,Xn="arcade-boost",es="handlingModel",ts="Arcade handling with a boost",ns="Arcade riding plus a short speed boost on Shift, with a cooldown.",ss="Is the horse boost worth having?",as={},Yc={schemaVersion:Qn,id:Xn,group:es,label:ts,help:ns,question:ss,patch:as},Qc=Object.freeze(Object.defineProperty({__proto__:null,default:Yc,group:es,help:ns,id:Xn,label:ts,patch:as,question:ss,schemaVersion:Qn},Symbol.toStringTag,{value:"Module"})),os=1,rs="arcade",is="handlingModel",ls="Arcade handling, no boost",cs="Arcade riding with no boost.",ds="Is the horse boost worth having?",hs={horse:{boost:{enabled:!1}}},Xc={schemaVersion:os,id:rs,group:is,label:ls,help:cs,question:ds,patch:hs},ed=Object.freeze(Object.defineProperty({__proto__:null,default:Xc,group:is,help:cs,id:rs,label:ls,patch:hs,question:ds,schemaVersion:os},Symbol.toStringTag,{value:"Module"})),us=1,ms="limit-and-slowdown",ps="lootCarry",fs="Carry limit and weight slowdown",gs="You can only carry so much weight, and heavy loot slows you down.",bs="Does carry weight make choices interesting?",ws={carry:{limitEnabled:!0,slowdownEnabled:!0}},td={schemaVersion:us,id:ms,group:ps,label:fs,help:gs,question:bs,patch:ws},nd=Object.freeze(Object.defineProperty({__proto__:null,default:td,group:ps,help:gs,id:ms,label:fs,patch:ws,question:bs,schemaVersion:us},Symbol.toStringTag,{value:"Module"})),ys=1,vs="unlimited",ks="lootCarry",_s="Carry anything, no slowdown",Ss="Carry as much as you like at full speed.",Ts="Does carry weight make choices interesting?",$s={carry:{limitEnabled:!1,slowdownEnabled:!1}},sd={schemaVersion:ys,id:vs,group:ks,label:_s,help:Ss,question:Ts,patch:$s},ad=Object.freeze(Object.defineProperty({__proto__:null,default:sd,group:ks,help:Ss,id:vs,label:_s,patch:$s,question:Ts,schemaVersion:ys},Symbol.toStringTag,{value:"Module"})),xs=1,zs="heaviest",js="mountSpill",Ps="Good mount spills: Your heaviest item",Rs="A good (not perfect) mount drops your heaviest item.",Os="What should a good (amber) mount cost?",Cs={extraction:{mountSpill:"heaviest"}},od={schemaVersion:xs,id:zs,group:js,label:Ps,help:Rs,question:Os,patch:Cs},rd=Object.freeze(Object.defineProperty({__proto__:null,default:od,group:js,help:Rs,id:zs,label:Ps,patch:Cs,question:Os,schemaVersion:xs},Symbol.toStringTag,{value:"Module"})),Vs=1,As="random",Ds="mountSpill",Ms="Good mount spills: One item at random",Es="A good (not perfect) mount drops one item at random.",Ls="What should a good (amber) mount cost?",qs={extraction:{mountSpill:"random"}},id={schemaVersion:Vs,id:As,group:Ds,label:Ms,help:Es,question:Ls,patch:qs},ld=Object.freeze(Object.defineProperty({__proto__:null,default:id,group:Ds,help:Es,id:As,label:Ms,patch:qs,question:Ls,schemaVersion:Vs},Symbol.toStringTag,{value:"Module"})),Hs=1,Is="share",Ns="mountSpill",Ws="Good mount spills: A share of carried value",Gs="A good (not perfect) mount drops a share (30%) of the value you carry.",Bs="What should a good (amber) mount cost?",Fs={extraction:{mountSpill:"share"}},cd={schemaVersion:Hs,id:Is,group:Ns,label:Ws,help:Gs,question:Bs,patch:Fs},dd=Object.freeze(Object.defineProperty({__proto__:null,default:cd,group:Ns,help:Gs,id:Is,label:Ws,patch:Fs,question:Bs,schemaVersion:Hs},Symbol.toStringTag,{value:"Module"})),Zs=1,Us="heading",Ks="steering",Js="Heading-relative",Ys="Left and right turn the horse from the way it is facing.",Qs="Which steering feels better in the isometric view?",Xs={horse:{steering:"heading"}},hd={schemaVersion:Zs,id:Us,group:Ks,label:Js,help:Ys,question:Qs,patch:Xs},ud=Object.freeze(Object.defineProperty({__proto__:null,default:hd,group:Ks,help:Ys,id:Us,label:Js,patch:Xs,question:Qs,schemaVersion:Zs},Symbol.toStringTag,{value:"Module"})),ea=1,ta="screen",na="steering",sa="Screen-relative",aa="Arrow keys point the horse that way on screen.",oa="Which steering feels better in the isometric view?",ra={horse:{steering:"screen"}},md={schemaVersion:ea,id:ta,group:na,label:sa,help:aa,question:oa,patch:ra},pd=Object.freeze(Object.defineProperty({__proto__:null,default:md,group:na,help:aa,id:ta,label:sa,patch:ra,question:oa,schemaVersion:ea},Symbol.toStringTag,{value:"Module"})),ia=1,la="coast",ca="throttleModel",da="Coast under drag",ha="Let go of W and the horse slows down under drag.",ua="What should releasing W do?",ma={horse:{throttleModel:"coast"}},fd={schemaVersion:ia,id:la,group:ca,label:da,help:ha,question:ua,patch:ma},gd=Object.freeze(Object.defineProperty({__proto__:null,default:fd,group:ca,help:ha,id:la,label:da,patch:ma,question:ua,schemaVersion:ia},Symbol.toStringTag,{value:"Module"})),pa=1,fa="cruise",ga="throttleModel",ba="Cruise target",wa="W and S set a target speed that the horse holds.",ya="What should releasing W do?",va={horse:{throttleModel:"cruise"}},bd={schemaVersion:pa,id:fa,group:ga,label:ba,help:wa,question:ya,patch:va},wd=Object.freeze(Object.defineProperty({__proto__:null,default:bd,group:ga,help:wa,id:fa,label:ba,patch:va,question:ya,schemaVersion:pa},Symbol.toStringTag,{value:"Module"})),ka=1,_a="hold",Sa="throttleModel",Ta="Hold speed",$a="Let go of W and the horse keeps its speed.",xa="What should releasing W do?",za={horse:{throttleModel:"hold"}},yd={schemaVersion:ka,id:_a,group:Sa,label:Ta,help:$a,question:xa,patch:za},vd=Object.freeze(Object.defineProperty({__proto__:null,default:yd,group:Sa,help:$a,id:_a,label:Ta,patch:za,question:xa,schemaVersion:ka},Symbol.toStringTag,{value:"Module"})),ja=1,Pa="off",Ra="timer",Oa="No timer",Ca="No run countdown, so a run never expires: for testing the train at your own pace.",Va="Test the train without the run timer?",Aa={countdown:{enabled:!1}},kd={schemaVersion:ja,id:Pa,group:Ra,label:Oa,help:Ca,question:Va,patch:Aa},_d=Object.freeze(Object.defineProperty({__proto__:null,default:kd,group:Ra,help:Ca,id:Pa,label:Oa,patch:Aa,question:Va,schemaVersion:ja},Symbol.toStringTag,{value:"Module"})),Da=1,Ma="on",Ea="timer",La="Run countdown",qa="A run has its countdown and expires when it runs out.",Ha="Test the train without the run timer?",Ia={},Sd={schemaVersion:Da,id:Ma,group:Ea,label:La,help:qa,question:Ha,patch:Ia},Td=Object.freeze(Object.defineProperty({__proto__:null,default:Sd,group:Ea,help:qa,id:Ma,label:La,patch:Ia,question:Ha,schemaVersion:Da},Symbol.toStringTag,{value:"Module"})),Na=1,Wa="fixed-countdown",Ga="trainClock",Ba="Fixed countdown (train baseSec x scale, heat drains it)",Fa="Should the run's clock be a fixed countdown or the time to the next town?",Za={},$d={schemaVersion:Na,id:Wa,group:Ga,label:Ba,question:Fa,patch:Za},xd=Object.freeze(Object.defineProperty({__proto__:null,default:$d,group:Ga,id:Wa,label:Ba,patch:Za,question:Fa,schemaVersion:Na},Symbol.toStringTag,{value:"Module"})),Ua=1,Ka="next-town",Ja="trainClock",Ya="Time until the train reaches the next town (open lines)",Qa="Should the run's clock be a fixed countdown or the time to the next town?",Xa={countdown:{trainClock:"next-town"}},zd={schemaVersion:Ua,id:Ka,group:Ja,label:Ya,question:Qa,patch:Xa},jd=Object.freeze(Object.defineProperty({__proto__:null,default:zd,group:Ja,id:Ka,label:Ya,patch:Xa,question:Qa,schemaVersion:Ua},Symbol.toStringTag,{value:"Module"})),eo=1,to="all-mail",no="trainMix",so="Every train a mail train",ao="Every train is a mail train with loot and guards.",oo="Are blank decoy trains interesting?",ro={trainMix:{mode:"all-mail",blankShare:0}},Pd={schemaVersion:eo,id:to,group:no,label:so,help:ao,question:oo,patch:ro},Rd=Object.freeze(Object.defineProperty({__proto__:null,default:Pd,group:no,help:ao,id:to,label:so,patch:ro,question:oo,schemaVersion:eo},Symbol.toStringTag,{value:"Module"})),io=1,lo="map",co="trainMix",ho="The map's own trains",uo="Trains as the map defines them.",mo="Are blank decoy trains interesting?",po={trainMix:{mode:"map",blankShare:0}},Od={schemaVersion:io,id:lo,group:co,label:ho,help:uo,question:mo,patch:po},Cd=Object.freeze(Object.defineProperty({__proto__:null,default:Od,group:co,help:uo,id:lo,label:ho,patch:po,question:mo,schemaVersion:io},Symbol.toStringTag,{value:"Module"})),fo=1,go="mixed",bo="trainMix",wo="About half the trains blank",yo="About half the trains are blank decoys with no loot.",vo="Are blank decoy trains interesting?",ko={trainMix:{mode:"mixed",blankShare:.5}},Vd={schemaVersion:fo,id:go,group:bo,label:wo,help:yo,question:vo,patch:ko},Ad=Object.freeze(Object.defineProperty({__proto__:null,default:Vd,group:bo,help:yo,id:go,label:wo,patch:ko,question:vo,schemaVersion:fo},Symbol.toStringTag,{value:"Module"})),_o=1,So="mostly-blank",To="trainMix",$o="Mostly blank trains",xo="Most trains are blank decoys with no loot.",zo="Are blank decoy trains interesting?",jo={trainMix:{mode:"mostly-blank",blankShare:.75}},Dd={schemaVersion:_o,id:So,group:To,label:$o,help:xo,question:zo,patch:jo},Md=Object.freeze(Object.defineProperty({__proto__:null,default:Dd,group:To,help:xo,id:So,label:$o,patch:jo,question:zo,schemaVersion:_o},Symbol.toStringTag,{value:"Module"})),Po=1,Ro="auto",Oo="trainSwitch",Co="Riding closer switches trains",Vo="Riding close to another train makes it your committed train.",Ao="Is switching your committed train better on a key (Tab) or automatic when you ride closer to another train?",Do={commit:{autoSwitch:!0}},Ed={schemaVersion:Po,id:Ro,group:Oo,label:Co,help:Vo,question:Ao,patch:Do},Ld=Object.freeze(Object.defineProperty({__proto__:null,default:Ed,group:Oo,help:Vo,id:Ro,label:Co,patch:Do,question:Ao,schemaVersion:Po},Symbol.toStringTag,{value:"Module"})),Mo=1,Eo="key",Lo="trainSwitch",qo="Tab switches trains",Ho="Tab switches your committed train to the nearest one.",Io="Is switching your committed train better on a key (Tab) or automatic when you ride closer to another train?",No={},qd={schemaVersion:Mo,id:Eo,group:Lo,label:qo,help:Ho,question:Io,patch:No},Hd=Object.freeze(Object.defineProperty({__proto__:null,default:qd,group:Lo,help:Ho,id:Eo,label:qo,patch:No,question:Io,schemaVersion:Mo},Symbol.toStringTag,{value:"Module"})),Wo=1,Go="alpha-default",Bo={boardingFailure:"time-and-damage",steering:"heading",throttleModel:"coast",collisionDamage:"on",trainSwitch:"key",lootCarry:"limit-and-slowdown",trainMix:"mixed",guardCatch:"thrown-off",handlingModel:"arcade-boost",mountSpill:"share",trainClock:"next-town",guards:"on",timer:"on"},Fo={"alpha-flats":{trainMix:"all-mail"}},Zo={day:{clock:!0},life:{mode:"permadeath",trainsPerDay:0,days:0,tickets:[{id:"ticket-out",name:"A ticket out of the territory",stamp:"GOT OUT",price:1500}]}},Id={schemaVersion:Wo,id:Go,variants:Bo,mapVariants:Fo,values:Zo},Nd=Object.freeze(Object.defineProperty({__proto__:null,default:Id,id:Go,mapVariants:Fo,schemaVersion:Wo,values:Zo,variants:Bo},Symbol.toStringTag,{value:"Module"})),Uo=1,Ko="big-windows",Jo={},Yo={trains:{"mail-express":{layouts:["mail-car-d","mail-car-e"]}}},Wd={schemaVersion:Uo,id:Ko,extends:"alpha-default",variants:Jo,values:Yo},Gd=Object.freeze(Object.defineProperty({__proto__:null,default:Wd,id:Ko,schemaVersion:Uo,values:Yo,variants:Jo},Symbol.toStringTag,{value:"Module"})),Qo=1,Xo="combat-test",er={trainMix:"all-mail"},tr={combat:{enabled:!0}},Bd={schemaVersion:Qo,id:Xo,extends:"alpha-default",variants:er,values:tr},Fd=Object.freeze(Object.defineProperty({__proto__:null,default:Bd,id:Xo,schemaVersion:Qo,values:tr,variants:er},Symbol.toStringTag,{value:"Module"})),nr=1,sr="doors-both-sides",ar={},or={trains:{"mail-express":{layouts:["mail-car-a"]}}},Zd={schemaVersion:nr,id:sr,extends:"alpha-default",variants:ar,values:or},Ud=Object.freeze(Object.defineProperty({__proto__:null,default:Zd,id:sr,schemaVersion:nr,values:or,variants:ar},Symbol.toStringTag,{value:"Module"})),rr=1,ir="doors-only",lr={},cr={boarding:{targets:{doors:!0,platforms:"none",sideLadders:!1}}},Kd={schemaVersion:rr,id:ir,extends:"alpha-default",variants:lr,values:cr},Jd=Object.freeze(Object.defineProperty({__proto__:null,default:Kd,id:ir,schemaVersion:rr,values:cr,variants:lr},Symbol.toStringTag,{value:"Module"})),dr=1,hr="fall-test",ur={trainMix:"all-mail"},mr={outside:{roof:{ladderCarShare:1}}},Yd={schemaVersion:dr,id:hr,extends:"alpha-default",variants:ur,values:mr},Qd=Object.freeze(Object.defineProperty({__proto__:null,default:Yd,id:hr,schemaVersion:dr,values:mr,variants:ur},Symbol.toStringTag,{value:"Module"})),pr=1,fr="fixed-clock",gr={trainClock:"fixed-countdown"},Xd={schemaVersion:pr,id:fr,extends:"alpha-default",variants:gr},eh=Object.freeze(Object.defineProperty({__proto__:null,default:Xd,id:fr,schemaVersion:pr,variants:gr},Symbol.toStringTag,{value:"Module"})),br=1,wr="guards-home",yr={},vr={ai:{rounds:{share:0,walkerChance:0}}},th={schemaVersion:br,id:wr,extends:"alpha-default",variants:yr,values:vr},nh=Object.freeze(Object.defineProperty({__proto__:null,default:th,id:wr,schemaVersion:br,values:vr,variants:yr},Symbol.toStringTag,{value:"Module"})),kr=1,_r="heat-bands-only",Sr={},Tr={ai:{guardMemory:{enabled:!1}}},sh={schemaVersion:kr,id:_r,extends:"alpha-default",variants:Sr,values:Tr},ah=Object.freeze(Object.defineProperty({__proto__:null,default:sh,id:_r,schemaVersion:kr,values:Tr,variants:Sr},Symbol.toStringTag,{value:"Module"})),$r=1,xr="heat-guards-off",zr={},jr={ai:{heatGuards:{enabled:!1},guardMemory:{enabled:!1}}},oh={schemaVersion:$r,id:xr,extends:"alpha-default",variants:zr,values:jr},rh=Object.freeze(Object.defineProperty({__proto__:null,default:oh,id:xr,schemaVersion:$r,values:jr,variants:zr},Symbol.toStringTag,{value:"Module"})),Pr=1,Rr="heat-harsh",Or={},Cr={heat:{sources:{lootTaken:3},lootHeatScale:1.5},ai:{guardMemory:{sightBonusTiles:8,hearingScale:1.5}}},ih={schemaVersion:Pr,id:Rr,extends:"alpha-default",variants:Or,values:Cr},lh=Object.freeze(Object.defineProperty({__proto__:null,default:ih,id:Rr,schemaVersion:Pr,values:Cr,variants:Or},Symbol.toStringTag,{value:"Module"})),Vr=1,Ar="heat-only",Dr={guardCatch:"heat-only"},ch={schemaVersion:Vr,id:Ar,extends:"alpha-default",variants:Dr},dh=Object.freeze(Object.defineProperty({__proto__:null,default:ch,id:Ar,schemaVersion:Vr,variants:Dr},Symbol.toStringTag,{value:"Module"})),Mr=1,Er="long-train",Lr={},qr={trains:{"mail-express":{carCount:6,maxSideDoorCars:2}},loot:{densityScale:.7}},hh={schemaVersion:Mr,id:Er,extends:"alpha-default",variants:Lr,values:qr},uh=Object.freeze(Object.defineProperty({__proto__:null,default:hh,id:Er,schemaVersion:Mr,values:qr,variants:Lr},Symbol.toStringTag,{value:"Module"})),Hr=1,Ir="map-trains",Nr={trainMix:"map"},mh={schemaVersion:Hr,id:Ir,extends:"alpha-default",variants:Nr},ph=Object.freeze(Object.defineProperty({__proto__:null,default:mh,id:Ir,schemaVersion:Hr,variants:Nr},Symbol.toStringTag,{value:"Module"})),Wr=1,Gr="medium-run",Br={},Fr={countdown:{scale:4},loot:{densityScale:4}},fh={schemaVersion:Wr,id:Gr,extends:"alpha-default",variants:Br,values:Fr},gh=Object.freeze(Object.defineProperty({__proto__:null,default:fh,id:Gr,schemaVersion:Wr,values:Fr,variants:Br},Symbol.toStringTag,{value:"Module"})),Zr=1,Ur="mount-meter-wide",Kr={},Jr={extraction:{meter:{sweepPeriodSec:2.4,zoneWidths:[.08,.25]}}},bh={schemaVersion:Zr,id:Ur,extends:"alpha-default",variants:Kr,values:Jr},wh=Object.freeze(Object.defineProperty({__proto__:null,default:bh,id:Ur,schemaVersion:Zr,values:Jr,variants:Kr},Symbol.toStringTag,{value:"Module"})),Yr=1,Qr="no-boost",Xr={handlingModel:"arcade"},yh={schemaVersion:Yr,id:Qr,extends:"alpha-default",variants:Xr},vh=Object.freeze(Object.defineProperty({__proto__:null,default:yh,id:Qr,schemaVersion:Yr,variants:Xr},Symbol.toStringTag,{value:"Module"})),ei=1,ti="no-carry-limit",ni={lootCarry:"unlimited"},kh={schemaVersion:ei,id:ti,extends:"alpha-default",variants:ni},_h=Object.freeze(Object.defineProperty({__proto__:null,default:kh,id:ti,schemaVersion:ei,variants:ni},Symbol.toStringTag,{value:"Module"})),si=1,ai="roguelite",oi={},ri={life:{mode:"permadeath",trainsPerDay:0,days:0,tickets:[{id:"ticket-out",name:"A ticket out of the territory",stamp:"GOT OUT",price:1500}]}},Sh={schemaVersion:si,id:ai,extends:"alpha-default",variants:oi,values:ri},Th=Object.freeze(Object.defineProperty({__proto__:null,default:Sh,id:ai,schemaVersion:si,values:ri,variants:oi},Symbol.toStringTag,{value:"Module"})),ii=1,li="roof-edge-test",ci={trainMix:"all-mail"},di={playtest:{edgeGuards:!0},trains:{"mail-express":{carCount:2,guards:{base:1,perCar:.5}}},outside:{roof:{ladderCarShare:1}}},$h={schemaVersion:ii,id:li,extends:"alpha-default",variants:ci,values:di},xh=Object.freeze(Object.defineProperty({__proto__:null,default:$h,id:li,schemaVersion:ii,values:di,variants:ci},Symbol.toStringTag,{value:"Module"})),hi=1,ui="short-day",mi={},pi={day:{clock:!0,lengthSec:240,duskSec:60,nightGraceSec:30}},zh={schemaVersion:hi,id:ui,extends:"alpha-default",variants:mi,values:pi},jh=Object.freeze(Object.defineProperty({__proto__:null,default:zh,id:ui,schemaVersion:hi,values:pi,variants:mi},Symbol.toStringTag,{value:"Module"})),fi=1,gi="slow-search",bi={},wi={verbs:{search:{timeScale:2.5}},countdown:{scale:4}},Ph={schemaVersion:fi,id:gi,extends:"alpha-default",variants:bi,values:wi},Rh=Object.freeze(Object.defineProperty({__proto__:null,default:Ph,id:gi,schemaVersion:fi,values:wi,variants:bi},Symbol.toStringTag,{value:"Module"})),yi=1,vi="small-cars",ki={},_i={trains:{"mail-express":{engine:"small-engine",carType:"small-mail-car",caboose:"small-caboose"},blank:{engine:"small-engine",carType:"small-blank-car",caboose:"small-caboose"}}},Oh={schemaVersion:yi,id:vi,extends:"alpha-default",variants:ki,values:_i},Ch=Object.freeze(Object.defineProperty({__proto__:null,default:Oh,id:vi,schemaVersion:yi,values:_i,variants:ki},Symbol.toStringTag,{value:"Module"})),Si=1,Ti="spill-heaviest",$i={mountSpill:"heaviest"},Vh={schemaVersion:Si,id:Ti,extends:"alpha-default",variants:$i},Ah=Object.freeze(Object.defineProperty({__proto__:null,default:Vh,id:Ti,schemaVersion:Si,variants:$i},Symbol.toStringTag,{value:"Module"})),xi=1,zi="spill-random",ji={mountSpill:"random"},Dh={schemaVersion:xi,id:zi,extends:"alpha-default",variants:ji},Mh=Object.freeze(Object.defineProperty({__proto__:null,default:Dh,id:zi,schemaVersion:xi,variants:ji},Symbol.toStringTag,{value:"Module"})),Pi=1,Ri="spill-share",Oi={mountSpill:"share"},Eh={schemaVersion:Pi,id:Ri,extends:"alpha-default",variants:Oi},Lh=Object.freeze(Object.defineProperty({__proto__:null,default:Eh,id:Ri,schemaVersion:Pi,variants:Oi},Symbol.toStringTag,{value:"Module"})),Ci=1,Vi="start-aboard",Ai={trainMix:"all-mail"},Di={playtest:{startAboard:!0}},qh={schemaVersion:Ci,id:Vi,extends:"alpha-default",variants:Ai,values:Di},Hh=Object.freeze(Object.defineProperty({__proto__:null,default:qh,id:Vi,schemaVersion:Ci,values:Di,variants:Ai},Symbol.toStringTag,{value:"Module"})),Mi=1,Ei="train-walker",Li={},qi={ai:{rounds:{share:0,walkerChance:1}}},Ih={schemaVersion:Mi,id:Ei,extends:"long-train",variants:Li,values:qi},Nh=Object.freeze(Object.defineProperty({__proto__:null,default:Ih,id:Ei,schemaVersion:Mi,values:qi,variants:Li},Symbol.toStringTag,{value:"Module"})),Hi=1,Ii="wanted-3",Ni={},Wi={wanted:{forceLevel:3}},Wh={schemaVersion:Hi,id:Ii,extends:"alpha-default",variants:Ni,values:Wi},Gh=Object.freeze(Object.defineProperty({__proto__:null,default:Wh,id:Ii,schemaVersion:Hi,values:Wi,variants:Ni},Symbol.toStringTag,{value:"Module"})),Gi=1,Bi="wanted-decay-none",Fi={},Zi={wanted:{forceLevel:3,practiceMoves:!0,decay:"none"}},Bh={schemaVersion:Gi,id:Bi,extends:"alpha-default",variants:Fi,values:Zi},Fh=Object.freeze(Object.defineProperty({__proto__:null,default:Bh,id:Bi,schemaVersion:Gi,values:Zi,variants:Fi},Symbol.toStringTag,{value:"Module"})),Ui=1,Ki="wanted-decay-per-day",Ji={},Yi={wanted:{forceLevel:3,practiceMoves:!0,decay:"per-day"}},Zh={schemaVersion:Ui,id:Ki,extends:"alpha-default",variants:Ji,values:Yi},Uh=Object.freeze(Object.defineProperty({__proto__:null,default:Zh,id:Ki,schemaVersion:Ui,values:Yi,variants:Ji},Symbol.toStringTag,{value:"Module"})),Qi=1,Xi="wanted-decay-quiet",el={},tl={wanted:{forceLevel:3,practiceMoves:!0,decay:"per-quiet-day"}},Kh={schemaVersion:Qi,id:Xi,extends:"alpha-default",variants:el,values:tl},Jh=Object.freeze(Object.defineProperty({__proto__:null,default:Kh,id:Xi,schemaVersion:Qi,values:tl,variants:el},Symbol.toStringTag,{value:"Module"})),Yh=1,Qh="big-windows",Xh="Big-window cars",eu="From PR #35 (questions 6 and 17): is being spotted through windows and open doors fair, and can you tell from outside which wall cells are windows? Should every car have big windows, or keep a mix?",tu=35,nu=[{id:"mix",name:"Mixed layouts"},{id:"big",name:"Big windows only",preset:"big-windows"}],su=["outcomes","lootCarried","lootLeft","length"],au="done",ou=`Being spotted through the windows makes being on the outside of the train interesting. It makes me also wonder if we should have our own view cone inside the windows or inside of the car when we are at the end of it though..

I think a mix is best, big windows definitely make it tougher to use the outside of the train, but they do encourage using the roof of the train so that's good.`,ru={schemaVersion:Yh,id:Qh,title:Xh,question:eu,pr:tu,setups:nu,numbers:su,status:au,conclusion:ou},iu=1,lu="caboose-early",cu="Cabooses early in a life",du="From the PR #74 playtest: with nothing earned yet, 8 trains in 10 have a caboose, falling to 1 in 5 by $2,000 earned (earned this life, so a new outlaw starts with cabooses common again). Does a fresh outlaw get a fair way aboard, and does it still feel earned later?",hu=65,uu=[{id:"boost",name:"Common early (default)"},{id:"flat",name:"Always 1 in 5",set:{"trains.mail-express.cabooseEarly.share":.2}}],mu=["aboard","toBoard","jumps","outcomes","lootCarried"],pu="open",fu={schemaVersion:iu,id:lu,title:cu,question:du,pr:hu,setups:uu,numbers:mu,status:pu},gu=1,bu="caboose-guard",wu="A guard in the caboose",yu="One of the guards patrols the caboose 3 times in 10 (guards.cabooseChance). Riding near its rear, can you see the guard when it approaches the rear door, and does that make the platform a fair gamble?",vu=65,ku={set:{"trains.mail-express.cabooseShare":1}},_u=[{id:"empty",name:"Never a guard",set:{"trains.mail-express.guards.cabooseChance":0}},{id:"some",name:"3 in 10 (default)"},{id:"always",name:"Always a guard",set:{"trains.mail-express.guards.cabooseChance":1}}],Su=["aboard","heat","outcomes","damage","lootCarried"],Tu="open",$u={schemaVersion:gu,id:bu,title:wu,question:yu,pr:vu,base:ku,setups:_u,numbers:Su,status:Tu},xu=1,zu="camp-stash",ju="Does camping still win every time",Pu="From PR #72, after the camping doc: making camp now moves your saddlebag into a stash (lost if you die), costs $100 + $50 per wanted level in supplies and doesn't heal; you bank by holding C at a town to take the stage home. Do you still camp after every train and loop back to the same spot, or do you push on toward a town? Against the old camp (banks, free, full heal).",Ru=72,Ou={map:"line"},Cu=[{id:"stash",name:"Stash, fee, no heal (new default)"},{id:"old-camp",name:"Old camp: banks, free, heals",set:{"bank.campStash":!1,"bank.campFee":0,"bank.campFeePerWanted":0,"bank.campHeals":!0}}],Vu=["outcomes","banked","lootLost","damage"],Au="open",Du={schemaVersion:xu,id:zu,title:ju,question:Pu,pr:Ru,base:Ou,setups:Cu,numbers:Vu,status:Au},Mu=1,Eu="cancel-cost",Lu="Should a cancel cost wanted",qu="From PR #46 (question 2): expiry costs a wanted level and a cancel costs nothing. Do you press Esc just before time runs out to dodge the +1? Should a cancel cost a level too?",Hu=46,Iu=[{id:"free",name:"Cancel is free"},{id:"costs",name:"Cancel costs a level",set:{"outcomePolicy.cancelled.wantedDelta":1}}],Nu=["outcomes","wanted","timeLeft"],Wu="done",Gu="No, and really this is just a debug control: it won't be in the final game while you are on the train. Cancel stays free.",Bu={schemaVersion:Mu,id:Eu,title:Lu,question:qu,pr:Hu,setups:Iu,numbers:Nu,status:Wu,conclusion:Gu},Fu=1,Zu="combat-test",Uu="Combat test",Ku="A revolver aboard, picked on the item wheel (hold T: rocks, revolver, hands), 0.8 s to draw, 6 rounds + 12 spare, 3 s reloads; guards who see it drawn go alert, and guards shoot back once you fire or heat is high. Does the gun stay a last resort rather than the go-to, is a gunfight a real risk without being an instant loss, and should a shot bring the whole train?",Ju=109,Yu={preset:"combat-test"},Qu=[{id:"off",name:"No guns (as now)",set:{"combat.enabled":!1}},{id:"on",name:"Revolver, guards shoot back"},{id:"train-comes",name:"A shot brings the whole train",set:{"combat.shot.restOfTrain.respond":"alert"}}],Xu=["outcomes","banked","damage","combat","thrownOff"],em={schemaVersion:Fu,id:Zu,title:Uu,question:Ku,pr:Ju,base:Yu,setups:Qu,numbers:Xu},tm=1,nm="day-length",sm="How long a day of daylight lasts",am="From the day clock PR: the day is a budget of daylight for a few trains. Which length makes picking trains and choosing when to stop feel like real choices, without rushing the robbery or leaving you waiting?",om=74,rm={map:"line",preset:"roguelite"},im=[{id:"short",name:"8 minutes",set:{"day.lengthSec":480,"day.duskSec":90}},{id:"default",name:"12 minutes (default)"},{id:"long",name:"16 minutes",set:{"day.lengthSec":960,"day.duskSec":150}}],lm=["outcomes","banked","lootLost","length","damage"],cm={schemaVersion:tm,id:nm,title:sm,question:am,pr:om,base:rm,setups:im,numbers:lm},dm=1,hm="distraction-rocks",um="Distraction rocks",mm="Core loop PR: click to throw a rock where you point (also while your horse is coming); it flies over crates and barrels, and guards near where it lands go to look. Do 2 rocks at 9 tiles pull a guard off the prize without being too strong?",pm=68,fm=[{id:"none",name:"No rocks",set:{"verbs.throw.perRun":0}},{id:"two",name:"2 rocks, 9 tiles (default)"},{id:"short",name:"Before: 6 tiles, stopped by crates",set:{"verbs.throw.rangeTiles":6,"verbs.throw.overFurniture":!1}},{id:"three-far",name:"Round 1: 3 rocks, 14 tiles",set:{"verbs.throw.perRun":3,"verbs.throw.rangeTiles":14}}],gm=["outcomes","banked","lootLeft","heat"],bm="done",wm="Round 1: half the car (14 tiles) is too far now they fly over furniture; 9 tiles and 2 rocks again. Throwing should work while the horse is coming (fixed, confirmed working). More rocks (4+) could be a temporary or permanent character boost later.",ym={schemaVersion:dm,id:hm,title:um,question:mm,pr:pm,setups:fm,numbers:gm,status:bm,conclusion:wm},vm=1,km="fall-cost",_m="What falling off the train costs",Sm="From PR #35 (question 8): a rock knocking you off costs failure damage and half your loot, but the doors stay open. Falling off a roof (bad jump or slip) costs the same. Should a fall cost less than being caught (keep the loot), the same, or all of it?",Tm=35,$m={preset:"fall-test",set:{"trains.mail-express.guards.perCar":0},map:"rock-cut"},xm=[{id:"half",name:"Lose half",set:{"ai.roofFallLootShare":.5}},{id:"none",name:"Keep the loot",set:{"ai.fellLootShare":0,"ai.roofFallLootShare":0}},{id:"all",name:"Lose it all",set:{"ai.fellLootShare":1}}],zm=["outcomes","lootCarried","banked","damage"],jm="done",Pm=`A rock knocking you off the side can still cost half, but falling off the roof (a bad jump or a slip) should cost all of it, otherwise it's kinda an easy way to escape from the train (Devlin, issue #85, 2026-12-10; replaces the PR #61 answer "half seems like a good compromise"). New setting ai.roofFallLootShare, 1 by default; ai.fellLootShare (rocks) stays 0.5.`,Rm={schemaVersion:vm,id:km,title:_m,question:Sm,pr:Tm,base:$m,setups:xm,numbers:zm,status:jm,conclusion:Pm},Om=1,Cm="gentler-wanted",Vm="Gentler wanted",Am="Core loop PR (Devlin, 2026-11-10: +1 wanted for being thrown off or missing the stop is tough): should a bad run only cost that run? Compare the default with no wanted for being thrown off, and with neither.",Dm=68,Mm=[{id:"default",name:"Default (+1 for each)"},{id:"no-throw",name:"No wanted for thrown off",set:{"wanted.perThrowOff":0}},{id:"neither",name:"No wanted for either",set:{"wanted.perThrowOff":0,"outcomePolicy.expired.wantedDelta":0}}],Em=["outcomes","wanted","banked","lootLost"],Lm="done",qm="I think this will be superseded by #92 and yes getting thrown off should add a wanted level. We should keep the settings that let us turn it off though because we might want to change that when we switch to bounties.",Hm={schemaVersion:Om,id:Cm,title:Vm,question:Am,pr:Dm,setups:Mm,numbers:Em,status:Lm,conclusion:qm},Im=1,Nm="getaway-stakes",Wm="Does the getaway matter now",Gm="From PR #72 (the stakes PR): loot rides in your saddlebag until camp or a town, throw-offs cost 35% health, and wanted pays a loot bonus. Does getting away feel like it matters, compared with banking on F?",Bm=72,Fm=[{id:"stakes",name:"Stakes (new default)"},{id:"before",name:"Before: bank on F, 15% throws, no bonus",set:{"bank.atCamp":!1,"ai.thrownOffDamageFraction":.15,"wanted.lootBonusPerLevel":0}}],Zm=["outcomes","banked","lootLost","wanted"],Um="open",Km={schemaVersion:Im,id:Nm,title:Wm,question:Gm,pr:Bm,setups:Fm,numbers:Zm,status:Um},Jm=1,Ym="guard-catch",Qm="What happens when a guard catches you",Xm="From PR #28 (question 1): which makes guards a threat without being frustrating, being thrown off the train or heat only?",ep=28,tp=[{id:"thrown-off",name:"Thrown off"},{id:"heat-only",name:"Heat only",preset:"heat-only"}],np=["outcomes","lootCarried","heat","length"],sp="done",ap="Thrown off is the better behaviour and became the default; you also lose loot when thrown off (Devlin, PR #28, 2026-10-17).",op={schemaVersion:Jm,id:Ym,title:Qm,question:Xm,pr:ep,setups:tp,numbers:np,status:sp,conclusion:ap},rp=1,ip="guard-pace",lp="Guards no faster than you",cp="Core loop PR: out on a platform, ledge or roof, a chasing guard goes no faster than you could go there, slowed by what you carry. Does a chase outside feel fair now, even at high heat? Should the cap apply inside the cars too?",dp=68,hp=[{id:"outside",name:"Capped outside (default)"},{id:"off",name:"Before: no cap",set:{"ai.matchPlayerSpeed.outside":!1}},{id:"everywhere",name:"Capped inside too",set:{"ai.matchPlayerSpeed.inside":!0}},{id:"slower",name:"Guards at 0.9x your pace",set:{"ai.matchPlayerSpeed.scale":.9}}],up=["outcomes","banked","lootLeft","heat"],mp="done",pp="Part of the problem is getting the direction of movement correct for optimum speed when the train is turning (this is a controls issue)... I'm not sure exactly how to fix this. I don't want to make it too easy to get away on the outside of the car, maybe the 0.9x is a character boost that you can get later though.",fp={schemaVersion:rp,id:ip,title:lp,question:cp,pr:dp,setups:hp,numbers:up,status:mp,conclusion:pp},gp=1,bp="guard-rounds",wp="Guards walking between cars",yp="From PR #51: guards walk rounds to the next car, some trains have one walker who covers the whole train, and guards that meet stop to talk. Each setup starts you aboard. Does that make sneaking more interesting or just harder? Is half the guards on rounds right, and should 1 in 2 trains have a walker?",vp=51,kp=[{id:"mix",name:"Today's mix"},{id:"home",name:"Guards stay home",preset:"guards-home"},{id:"all",name:"Every guard on rounds",set:{"ai.rounds.share":1,"ai.rounds.walkerChance":0}},{id:"walker",name:"Walker on 6 cars",preset:"train-walker"}],_p=["spotted","thrownOff","outcomes","lootCarried","lootLeft","length"],Sp={set:{"playtest.startAboard":!0}},Tp="done",$p="I like the randomness that we have as default right now. It's hard to tell if a guard is on rounds or a walker. We should make sure we still have the walker when we have 5 cars.",xp={schemaVersion:gp,id:bp,title:wp,question:yp,pr:vp,setups:kp,numbers:_p,base:Sp,status:Tp,conclusion:$p},zp=1,jp="guard-search",Pp="Guards search where they lost you",Rp="From PR #90 (PR #58 playtest, question 3): a guard that loses you checks the last spot, then looks out nearby doors (both ways along the platform or ledge), across the gap between cars and past crates for about 5 s. Each setup starts you aboard. Get spotted, then hide. Does the guard feel smarter without making hiding pointless?",Op=90,Cp={set:{"playtest.startAboard":!0}},Vp=[{id:"search",name:"Search 5 places, 12 steps, cover"},{id:"off",name:"No search (old)",set:{"ai.search.enabled":!1}},{id:"small",name:"Search 3 places, 8 steps, no cover",set:{"ai.search.maxSpots":3,"ai.search.radiusTiles":8,"ai.search.places.cover":!1}}],Ap=["spotted","thrownOff","outcomes","lootCarried","length"],Dp={schemaVersion:zp,id:jp,title:Pp,question:Rp,pr:Op,base:Cp,setups:Vp,numbers:Ap},Mp=1,Ep="guards-near-openings",Lp="Seeing guards by side doors",qp="Riding within 6 tiles of a side door, guards in the door cone and guards within 2.5 tiles of that door show. Does that help pick a safe moment to jump on?",Hp=65,Ip={set:{"wanted.forceLevel":3}},Np=[{id:"off",name:"Door cone only",set:{"boarding.doorPeek.nearOpeningTiles":0}},{id:"near",name:"Near openings, 2.5 tiles (default)"},{id:"wide",name:"Near openings, 4 tiles",set:{"boarding.doorPeek.nearOpeningTiles":4}}],Wp=["aboard","toBoard","heat","outcomes","lootCarried"],Gp="open",Bp={schemaVersion:Mp,id:Ep,title:Lp,question:qp,pr:Hp,base:Ip,setups:Np,numbers:Wp,status:Gp},Fp=1,Zp="guards-talk",Up="Guards stop to talk",Kp="From PR #51 (question 6, Devlin's idea): a guard on rounds that meets another stops to talk, with a speech bubble and shorter cones. Each setup starts you aboard. Is that a fair window to slip past? Should talks last longer, or cut sight more?",Jp=51,Yp={preset:"long-train",set:{"playtest.startAboard":!0,"ai.rounds.share":1}},Qp=[{id:"talk",name:"Talk 8 s, quarter sight"},{id:"no-talk",name:"No talking",set:{"ai.talk.enabled":!1}},{id:"short",name:"Talk 5 s, half sight",set:{"ai.talk.durationSec":5,"ai.talk.sightScale":.5}}],Xp=["spotted","thrownOff","outcomes","lootCarried","length"],ef="done",tf="Talks of 8 s with a quarter-length cone feel like you could actually sneak past (PR #51, 2026-12-10); now the default. The speech bubble is clear; real lines of chatter later.",nf={schemaVersion:Fp,id:Zp,title:Up,question:Kp,pr:Jp,base:Yp,setups:Qp,numbers:Xp,status:ef,conclusion:tf},sf=1,af="heat-guards",of="Heat and guards",rf="Gate experiment 5 (PR #58): as heat climbs, guards see, hear and chase better, and a guard that spots you remembers you. Does heat make a greedy robbery feel dangerous at the right point? Is harsh still fun?",lf=58,cf={map:"line"},df=[{id:"off",name:"Off",preset:"heat-guards-off"},{id:"bands",name:"Bands only",preset:"heat-bands-only"},{id:"default",name:"Bands and memory"},{id:"harsh",name:"Harsh",preset:"heat-harsh"}],hf=["outcomes","heat","heatRoll","lootCarried","banked","lootLeft"],uf="done",mf="Keep bands and memory on (default); longer sight is the most noticeable. Harsh is too tough and won't be used. Loot heat now scales with item value (Devlin, PR #58, 2026-12-10).",pf={schemaVersion:sf,id:af,title:of,question:rf,pr:lf,base:cf,setups:df,numbers:hf,status:uf,conclusion:mf},ff=1,gf="heavy-prizes",bf="Heavy prizes",wf="Core loop PR: carrying a prize slows your walk (carry.prizeSpeedScale). Does it make getting the prize out tense, or just slow?",yf=68,vf=[{id:"off",name:"Normal speed",set:{"carry.prizeSpeedScale":1}},{id:"default",name:"0.7x (default)"},{id:"half",name:"0.5x",set:{"carry.prizeSpeedScale":.5}}],kf=["outcomes","banked","lootLost","length"],_f="done",Sf="Heavy prizes definitely make it tougher. 0.5 would probably be too tough.",Tf={schemaVersion:ff,id:gf,title:bf,question:wf,pr:yf,setups:vf,numbers:kf,status:_f,conclusion:Sf},$f=1,xf="horse-boost",zf="Horse boost",jf="From PR #28: does the boost (now Shift, moved from C in PR #54) help you catch the train from the spawn and fix a bad approach? Do 1.5 s, +40% and the 6 s cooldown feel right?",Pf=28,Rf=[{id:"boost",name:"Boost (Shift)"},{id:"no-boost",name:"No boost",preset:"no-boost"}],Of=["toBoard","aboard","jumps","damage","outcomes"],Cf="done",Vf="The boost is good, I have also tested the speed and cooldown and I think the numbers we have here are good.",Af={schemaVersion:$f,id:xf,title:zf,question:jf,pr:Pf,setups:Rf,numbers:Of,status:Cf,conclusion:Vf},Df=1,Mf="horse-pace-clock",Ef="Horse pace window: pause and reset",Lf="From PR #62 (issues #60, #82): the 10 s pace window only counts down while the horse is level with you or still gaining, and a horse that falls 10 tiles behind comes again with a fresh window. Does that feel fair? Compare resetting at 6 tiles, and never resetting.",qf=62,Hf={map:"line"},If=[{id:"reset-10",name:"Resets at 10 tiles"},{id:"reset-6",name:"Resets at 6 tiles",set:{"extraction.paceResetTiles":6}},{id:"no-reset",name:"Never resets",set:{"extraction.paceResetTiles":1e3}}],Nf=["outcomes","whistles","timeLeft","length"],Wf="done",Gf="Pausing and resetting feels fair; 10 tiles is a good default (keep the setting). The reset happens quietly, with no notice.",Bf={schemaVersion:Df,id:Mf,title:Ef,question:Lf,pr:qf,base:Hf,setups:If,numbers:Nf,status:Wf,conclusion:Gf},Ff=1,Zf="horse-pathing",Uf="Called horse: pathing round rocks",Kf="From PR #62 (issue #82): the called horse paths round rocks and the train on a tile grid, slows for tight turns and asks you to whistle from the other side when stuck. Does it reach you reliably? Compare backing off when stuck, and mud not slowing it.",Jf=62,Yf={map:"line"},Qf=[{id:"push",name:"Keeps pushing (default)"},{id:"reroute",name:"Backs off when stuck",set:{"extraction.unstick":"reroute"}},{id:"mud-free",name:"Mud doesn't slow it",set:{"extraction.mudSpeedScale":1}}],Xf=["outcomes","whistles","length","timeLeft"],eg="done",tg="Reaches you reliably; still sticks on some rocks and rivers, which is OK. Pushing felt a little more reliable than backing off, so it is the default. Mud slows the called horse to 0.75 (less than riding).",ng={schemaVersion:Ff,id:Zf,title:Uf,question:Kf,pr:Jf,base:Yf,setups:Qf,numbers:Xf,status:eg,conclusion:tg},sg=1,ag="horse-unstick",og="Stuck horse: ride through or keep trying",rg="From PR #62 (issue #60): when the whistled horse gets stuck on rocks, it now rides through them for the rest of that call. Does that get you off the train more reliably, and does it look OK, compared with the old horse that keeps trying where it is?",ig=62,lg={map:"line"},cg=[{id:"pass-through",name:"Rides through when stuck"},{id:"keep-trying",name:"Keeps trying (old)",set:{"extraction.unstick":"off"}}],dg=["outcomes","whistles","length","damage"],hg="done",ug="Riding through rocks on screen is no good (issue #82); off screen is fine. PR #62 now paths round on a tile grid, backs off when stuck and asks you to whistle from the other side.",mg={schemaVersion:sg,id:ag,title:og,question:rg,pr:ig,base:lg,setups:cg,numbers:dg,status:hg,conclusion:ug},pg=1,fg="last-train",gg="How much the last train at dusk pays",bg="From the day clock PR: at dusk one train near you is marked as the last train, with an extra guard and some heat from the start. Is it worth the risk, and do you try for it or make camp?",wg=74,yg={map:"line",preset:"short-day"},vg=[{id:"x125",name:"x1.25 loot",set:{"day.lastTrain.lootMult":1.25}},{id:"x15",name:"x1.5 loot (default)"},{id:"x2",name:"x2 loot",set:{"day.lastTrain.lootMult":2}}],kg=["outcomes","banked","lootLost","heat","damage"],_g={schemaVersion:pg,id:fg,title:gg,question:bg,pr:wg,base:yg,setups:vg,numbers:kg},Sg=1,Tg="life-permadeath",$g="One outlaw's life (permadeath)",xg="From the life PR: with permadeath and a ticket out of the territory bought at a town (T), does a death feel fair, do you push your luck or get out early, and does the poster make you care? Against endless days.",zg=73,jg={map:"line"},Pg=[{id:"today",name:"Endless days: death ends the day",set:{"life.mode":"day"}},{id:"life",name:"Roguelite life",preset:"roguelite"}],Rg=["outcomes","banked","damage","wanted"],Og="done",Cg="Devlin 2026-12-16: permadeath becomes the default (life.mode kept as a setting), one ticket for now, new map per life. Rock crashes no longer kill (collision.obstacleCanKill). The poster doesn't make him care yet.",Vg={schemaVersion:Sg,id:Tg,title:$g,question:xg,pr:zg,base:jg,setups:Pg,numbers:Rg,status:Og,conclusion:Cg},Ag=1,Dg="line-stretches",Mg="Stretches on the open line",Eg="G10a: does cutting the line into named stretches (open flats, broken country, timber, river valleys, mesa country) give it character and make riding off the train more interesting than one theme for the whole line? Is the zoom limit per stretch good, and should the camera pick the zoom itself?",Lg=69,qg={map:"line"},Hg=[{id:"stretches",name:"Stretches, zoom limit"},{id:"auto-zoom",name:"Stretches, auto zoom",set:{"hud.stretchZoom":"auto"}},{id:"long",name:"Longer stretches (600-1,200)",set:{"mapGen.line.stretches.lengthTiles":"[600,1200]"}},{id:"one-theme",name:"One theme (before)",set:{"mapGen.line.stretches.enabled":!1,"hud.stretchZoom":"off"}}],Ig=["outcomes","length","lootCarried","banked"],Ng="done",Wg="Stretches give the line character and make you plan to board near open ones. Now: 200-500 tiles, auto zoom (timber 0.8), fewer flats with flats leading into each town, denser timber, signs can be turned off.",Gg={schemaVersion:Ag,id:Dg,title:Mg,question:Eg,pr:Lg,base:qg,setups:Hg,numbers:Ig,status:Ng,conclusion:Wg},Bg=1,Fg="loot-at-risk",Zg="Loot lost when caught",Ug="Core loop PR: escaping a guard means keeping your loot. Does losing all of it when thrown off make escapes matter, or is half better?",Kg=68,Jg=[{id:"all",name:"Lose all (default)"},{id:"half",name:"Lose half",set:{"ai.thrownOffLootShare":.5}}],Yg=["outcomes","lootLost","banked","lootCarried"],Qg="done",Xg="The HUD isn't super well designed right now. so we need to have a task to redesign it and better inform players of what is going on. I do think you should lose it all when you are thrown off though yes. We want it to be bad to be caught.",eb={schemaVersion:Bg,id:Fg,title:Zg,question:Ug,pr:Kg,setups:Jg,numbers:Yg,status:Qg,conclusion:Xg},tb=1,nb="loot-heat",sb="Heat per item taken",ab="Core loop PR: does more heat per item taken (heat.sources.lootTaken) make a big haul feel risky?",ob=68,rb=[{id:"one",name:"1 per item (default)"},{id:"two",name:"2 per item",set:{"heat.sources.lootTaken":2}},{id:"three",name:"3 per item",set:{"heat.sources.lootTaken":3}}],ib=["outcomes","heat","lootCarried","banked"],lb="done",cb="I wouldn't say that the heat for items is super noticeable or much of a deterrent. The heat is a useful mechanic, but I don't think it's stopping players from looting.",db={schemaVersion:tb,id:nb,title:sb,question:ab,pr:ob,setups:rb,numbers:ib,status:lb,conclusion:cb},hb=1,ub="medium-run-countdown",mb="Run length now that trains have loot",pb="Phase 2 M1 found 2:30 right and 10:00 too long, but that was before loot (PR #16: recheck in M2). With loot and guards, does the medium run (4x countdown, 4x loot) make a better robbery, or does it still drag?",fb=16,gb=[{id:"default",name:"Default countdown"},{id:"medium",name:"Medium run",preset:"medium-run"}],bb=["outcomes","length","lootCarried","lootLeft","timeLeft","heat"],wb="done",yb=`Closed without a verdict: loop-map countdown tuning won't carry over (Devlin, 2026-10-29: "The line map is really how this will work"). On the open line the clock is the time to the next town (train-clock experiment, PR #47), so run length is tuned through town spacing instead.`,vb={schemaVersion:hb,id:ub,title:mb,question:pb,pr:fb,setups:gb,numbers:bb,status:wb,conclusion:yb},kb=1,_b="mount-loss-readable",Sb="Seeing what a good mount cost",Tb="From PR #81 (issue #79): after a good mount the summary now waits 2.5 s, LOST LOOT names what fell and what you kept, and the summary lists it. Can you tell what you lost now? Which loss do you keep: one random item or 30% of the value?",$b=81,xb=[{id:"random",name:"Random item",preset:"spill-random"},{id:"share",name:"30% of value"}],zb=["lootLost","banked","mounts","outcomes"],jb={map:"alpha-flats"},Pb="done",Rb="Devlin, PR #81: the loss is more obvious now. 30% of value makes more sense; one random item is not punishing enough. 30% is now the default; the summary waits 3.5 s.",Ob={schemaVersion:kb,id:_b,title:Sb,question:Tb,pr:$b,setups:xb,numbers:zb,base:jb,status:Pb,conclusion:Rb},Cb=1,Vb="mount-meter",Ab="Mount meter width",Db="From PR #81 (issue #79): the jump-to-horse meter is wider and slower now (perfect 8%, good 25%, 2.4 s sweep; was 3%, 15%, 1.85 s). Can you land a perfect mount often enough, without it feeling free?",Mb=81,Eb=[{id:"wide",name:"Wider meter (new)",preset:"mount-meter-wide"},{id:"tight",name:"Old tight meter"}],Lb=["mounts","lootLost","banked","outcomes"],qb={map:"alpha-flats"},Hb="done",Ib="Devlin, PR #81: 8% / 25% at 2.4 s felt too easy; 5% / 20% at 2.1 s was tried, then Devlin kept the old tight meter (3% / 15% at 1.85 s) as the default.",Nb={schemaVersion:Cb,id:Vb,title:Ab,question:Db,pr:Mb,setups:Eb,numbers:Lb,base:qb,status:Hb,conclusion:Ib},Wb=1,Gb="mount-spill",Bb="What a good mount costs",Fb="From PR #29 (G15): a good (not perfect) mount loses some loot. Now that the stun and LOST LOOT text show it, which loss feels fair: one random item, the heaviest item, or 30% of the value?",Zb=29,Ub=[{id:"random",name:"Random item"},{id:"heaviest",name:"Heaviest item",preset:"spill-heaviest"},{id:"share",name:"30% of value",preset:"spill-share"}],Kb=["outcomes","lootCarried","banked","whistles"],Jb={map:"line"},Yb="done",Qb="It's hard to tell what you lost when the summary screen pops up right when you jump off. I also think it's hard to make a perfect landing with the current jump to horse meter. Losing the heaviest item is punishing... but maybe we should try to make it more clear. I think Random or 30% of value is appropriate, but we need to make it more clear.",Xb={schemaVersion:Wb,id:Gb,title:Bb,question:Fb,pr:Zb,setups:Ub,numbers:Kb,base:Jb,status:Yb,conclusion:Qb},ew=1,tw="peek-next-car",nw="See into the next car",sw="Core loop PR: near an end of your car (or on its platform), with a clear line through the end doors, the next car opens up gradually out to 9 tiles from you and its guards show. Guards show as far as they could see you, and their cones show through the walls 4 tiles before they can reach you. Is spotting fair now, and are prizes still hard to reach?",aw=68,ow=[{id:"default",name:"Peek 9, cones +4 (default)"},{id:"off",name:"Before: no peek or cones",set:{"hud.peekNextCar.enabled":!1,"hud.peekNextCar.matchGuardSight":!1,"hud.peekNextCar.coneMarginTiles":0}},{id:"short",name:"Peek 5 tiles",set:{"hud.peekNextCar.rangeTiles":5}},{id:"no-cones",name:"No cone warning",set:{"hud.peekNextCar.coneMarginTiles":0}}],rw=["outcomes","banked","lootLeft","heat"],iw="done",lw="Keep the car opening, gradual not all at once; the Pixi look (slices, closed part hiding the open part on north/south track) is accepted until the new renderer. Being surprised by guards that outrange the peek isn't fun, so their cones show before they can reach you.",cw={schemaVersion:ew,id:tw,title:nw,question:sw,pr:aw,setups:ow,numbers:rw,status:iw,conclusion:lw},dw=1,hw="prize-stakes",uw="Harder prizes",mw="Core loop PR (Devlin, 2026-11-10: good loot is too easy): which of the prize changes make the strongbox and mail sack feel earned without being a chore? Guarded cars, a slow and loud search (about 6 s), or both plus being heavy to carry (0.7x speed, the default)?",pw=68,fw=[{id:"old",name:"Old prizes",set:{"loot.prizePlacement":"any","loot.prize.searchTimeScale":1,"loot.prize.searchNoiseTiles":0,"carry.prizeSpeedScale":1}},{id:"guarded",name:"Guarded cars only",set:{"loot.prizePlacement":"guarded","loot.prize.searchTimeScale":1,"loot.prize.searchNoiseTiles":0,"carry.prizeSpeedScale":1}},{id:"slow-loud",name:"Slow, loud search only",set:{"loot.prizePlacement":"any","loot.prize.searchTimeScale":2.7,"loot.prize.searchNoiseTiles":6,"carry.prizeSpeedScale":1}},{id:"all",name:"All, plus heavy (default)"}],gw=["outcomes","banked","lootLeft","lootLost","length"],bw="done",ww="Prizes definitely feel harder. The slow and loud search and heaviness are definitely tougher which I think is good. The guarded car is also good, I like that it is always guarded.",yw={schemaVersion:dw,id:hw,title:uw,question:mw,pr:pw,setups:fw,numbers:gw,status:bw,conclusion:ww},vw=1,kw="quiet-boarding",_w="Quieter ways aboard at high wanted",Sw="From PR #65 (issue #60, question 1): at wanted 5, do the caboose platform and the side ladder give you a real chance to board unnoticed, while it still feels challenging? The caboose is always on here, to compare with doors only.",Tw=65,$w={set:{"wanted.forceLevel":5,"trains.mail-express.cabooseShare":1}},xw=[{id:"doors",name:"Doors only",preset:"doors-only"},{id:"quiet",name:"Caboose platform and side ladder"}],zw=["aboard","toBoard","jumps","heat","outcomes","lootCarried"],jw="open",Pw={schemaVersion:vw,id:kw,title:_w,question:Sw,pr:Tw,base:$w,setups:xw,numbers:zw,status:jw},Rw=1,Ow="roof-fall-alert",Cw="Should a roof fall differ from a rock fall",Vw="From PR #61 (question 2): a rock knock-off and a roof fall cost the same, except a roof fall also alerts the guards in that car and the next. On rock-cut, take both kinds of fall. Should a roof fall alert guards, or be as quiet as a rock?",Aw=61,Dw={preset:"fall-test",map:"rock-cut"},Mw=[{id:"alert",name:"Roof falls alert guards"},{id:"quiet",name:"Roof falls are quiet",set:{"outside.roof.fallAlert.enabled":!1}}],Ew=["outcomes","lootCarried","lootLost","heat","damage"],Lw="done",qw="Yes it seems like the roof fall should alert guards, that is an interesting mechanic, it should alert all guards in the car that you land on though",Hw={schemaVersion:Rw,id:Ow,title:Cw,question:Vw,pr:Aw,base:Dw,setups:Mw,numbers:Ew,status:Lw,conclusion:qw},Iw=1,Nw="roof-hatch",Ww="Roof hatch into the prize car",Gw="Core loop PR: the car with a prize gets a hatch in its roof (E over it drops you in, loud; E under it climbs out). Is it a useful second way in, or out when a guard is coming?",Bw=68,Fw=[{id:"none",name:"No hatches",set:{"outside.roof.hatch.cars":"none"}},{id:"prize",name:"Prize cars (default)"},{id:"all",name:"Every car",set:{"outside.roof.hatch.cars":"all"}}],Zw=["outcomes","banked","lootLeft","length"],Uw="done",Kw="The roof hatch is interesting yes, I don't think it should be on every car though. It is a good escape when a guard is coming at you, I like that guards don't follow you through it.",Jw={schemaVersion:Iw,id:Nw,title:Ww,question:Gw,pr:Bw,setups:Fw,numbers:Zw,status:Uw,conclusion:Kw},Yw=1,Qw="rounds-tuning",Xw="Rounds: pause and reach",ey="From PR #51 (questions 2 and 3): on a 6-car train with every patrolling guard on rounds, starting aboard, is the pause at each stop long enough to slip past? Should rounds reach one car each way, or two?",ty=51,ny={preset:"long-train",set:{"ai.rounds.share":1,"ai.rounds.walkerChance":0,"playtest.startAboard":!0}},sy=[{id:"pause-8",name:"8 s pause, 1 car"},{id:"pause-2",name:"2 s pause, 1 car",set:{"ai.rounds.pauseSec":2}},{id:"far",name:"8 s pause, 2 cars",set:{"ai.rounds.reachCars":2}}],ay=["spotted","thrownOff","outcomes","lootCarried","length"],oy="done",ry="An 8 s pause at each stop (PR #51, 2026-12-10); 2 s was too short. Rounds are interesting and more variety is good; reach stays 1 car with the walker covering the whole train at patrol pace.",iy={schemaVersion:Yw,id:Qw,title:Xw,question:ey,pr:ty,base:ny,setups:sy,numbers:ay,status:oy,conclusion:ry},ly=1,cy="score-robbery-bonus",dy="Score a life by robberies too",hy="From the life PR: the life score is the cash banked. Does adding $100 per robbery change how you play (more small hits, fewer big ones), and is that better?",uy=73,my={map:"line",preset:"roguelite"},py=[{id:"cash",name:"Cash only"},{id:"bonus",name:"+100 per robbery",set:{"score.perRobbery":100}}],fy=["outcomes","banked","lootCarried"],gy={schemaVersion:ly,id:cy,title:dy,question:hy,pr:uy,base:my,setups:py,numbers:fy},by=1,wy="side-ladder-meter",yy="Side ladder meter",vy="From PR #65 (question 6): a jump at the side ladder only lands in the meter's perfect zone (boarding.ladderPerfectOnly). Is that hard enough, or too hard, next to the door meter?",ky=65,_y=[{id:"perfect",name:"Perfect zone only (default)"},{id:"door",name:"Door meter",set:{"boarding.ladderPerfectOnly":!1}}],Sy=["aboard","toBoard","jumps","damage","heat"],Ty="open",$y={schemaVersion:by,id:wy,title:yy,question:vy,pr:ky,setups:_y,numbers:Sy,status:Ty},xy=1,zy="steering",jy="Steering on the horse",Py="From Phase 1 M2: is riding easier with heading steering (arrows turn the horse) or screen steering (arrows pick a screen direction)?",Ry=5,Oy=[{id:"heading",name:"Heading",variants:{steering:"heading"}},{id:"screen",name:"Screen",variants:{steering:"screen"}}],Cy=["aboard","toBoard","jumps","damage"],Vy="done",Ay="Heading steering became the default after the Phase 1 M2 playtest (Devlin, PR #5, 2026-10-09).",Dy={schemaVersion:xy,id:zy,title:jy,question:Py,pr:Ry,setups:Oy,numbers:Cy,status:Vy,conclusion:Ay},My=1,Ey="throttle-model",Ly="Throttle while chasing a train",qy="From Phase 1 M2: which throttle makes matching the train's speed easiest: coast (speed holds), hold (W to keep speed) or cruise (W/S set a target)?",Hy=5,Iy=[{id:"coast",name:"Coast",variants:{throttleModel:"coast"}},{id:"hold",name:"Hold",variants:{throttleModel:"hold"}},{id:"cruise",name:"Cruise",variants:{throttleModel:"cruise"}}],Ny=["aboard","toBoard","jumps","damage"],Wy="done",Gy="Coast became the default with heading steering (Devlin, PR #5, 2026-10-09). All three stay available as ?v=throttleModel:.",By={schemaVersion:My,id:Ey,title:Ly,question:qy,pr:Hy,setups:Iy,numbers:Ny,status:Wy,conclusion:Gy},Fy=1,Zy="time-aboard-heat",Uy="Heat from time aboard",Ky="From PR #16: should heat build up just from being aboard, or only from what you do?",Jy=16,Yy=[{id:"default",name:"0.33 heat per second"},{id:"none",name:"No time-aboard heat"}],Qy=["heat","timeLeft","length","outcomes"],Xy="done",ev="0.33 per second kept as the default (Devlin, PR #16, 2026-10-14). Removed in Phase 2 M6b (PR #58) when heat started driving guards, so both setups now play the same.",tv={schemaVersion:Fy,id:Zy,title:Uy,question:Ky,pr:Jy,setups:Yy,numbers:Qy,status:Xy,conclusion:ev},nv=1,sv="town-law",av="Town law: lawmen sweep the train in town",ov="Reaching a town no longer ends the run: trains ease down to 3.5 tiles/s, two lawmen step on at the front and one at the middle car, walk back and step off at the far limits sign; still aboard unseen, the clock runs to the next town. Is surviving a town tense and fair, and better than the PR #69 stopgap?",rv=92,iv={map:"line"},lv=[{id:"default",name:"Town law (default)"},{id:"stopgap",name:"PR #69 stopgap (run ends at town)",set:{"townLaw.enabled":!1,"countdown.townClock.enabled":!0}},{id:"g6",name:"As G6 shipped (engine clock, no law)",set:{"townLaw.enabled":!1}}],cv=["outcomes","length","lootCarried","banked","spotted","thrownOff"],dv={schemaVersion:nv,id:sv,title:av,question:ov,pr:rv,base:iv,setups:lv,numbers:cv},hv=1,uv="town-pace",mv="Town speed, train gap and train length",pv="Trains ease to 3.5 tiles/s in town, 5 cars. 900 apart still felt like a train was always in town (round 3), so the gap went to 1,200 ± 100; compare 1,000, 1,400, and 6-car trains.",fv=92,gv={map:"line"},bv=[{id:"default",name:"Gap 1,200 ± 100 (round 3 default)",set:{"mapGen.line.trainHeadwayTiles":1200}},{id:"gap-1000",name:"Gap 1,000 ± 100",set:{"mapGen.line.trainHeadwayTiles":1e3}},{id:"gap-1400",name:"Gap 1,400 ± 100 (now the default)",set:{"mapGen.line.trainHeadwayTiles":1400}},{id:"six-cars",name:"6-car trains",set:{"trains.mail-express.carCount":6,"trains.blank.carCount":6}}],wv=["outcomes","length","lootCarried","banked","spotted","thrownOff"],yv="done",vv="1,400 feels better (Devlin, PR #92, 2026-12-14). mapGen.line.trainHeadwayTiles is now 1400 (± 100); 5 cars stay.",kv={schemaVersion:hv,id:uv,title:mv,question:pv,pr:fv,base:gv,setups:bv,numbers:wv,status:yv,conclusion:vv},_v=1,Sv="town-quiet",Tv="Quiet window after each train",$v="The timetable now keeps each town empty for 60 s after a train clears it (its engine 200 tiles past the far sign), moving the whole 1,400 ± 100 gap range up as far as that needs, so gaps still vary. Does a town give you time after you hop off and ride through, without the line feeling empty? Compare 45 s, 90 s and no quiet window.",xv=92,zv={map:"line"},jv=[{id:"default",name:"60 s quiet (default)"},{id:"quiet-45",name:"45 s quiet",set:{"townLaw.quietAfterSec":45}},{id:"quiet-90",name:"90 s quiet",set:{"townLaw.quietAfterSec":90}},{id:"quiet-off",name:"No quiet window (gap only)",set:{"townLaw.quietAfterSec":0}}],Pv=["outcomes","length","lootCarried","banked","spotted","thrownOff"],Rv={schemaVersion:_v,id:Sv,title:Tv,question:$v,pr:xv,base:zv,setups:jv,numbers:Pv},Ov=1,Cv="town-spacing",Vv="Town spacing on the open line",Av="From PR #47 (question 3): with the next-town clock, town spacing sets how long a robbery lasts. Is the time from boarding to the next town about right with towns at least 1,200 tiles apart (about 2-4 minutes of train time), or should they be closer or farther apart? This feeds the Phase 2 M6 robbery time.",Dv=47,Mv={map:"line"},Ev=[{id:"close",name:"More towns (2-3, 800+ apart)",set:{"mapGen.line.towns.minGapTiles":800,"mapGen.line.towns.count":"[2,3]"}},{id:"default",name:"Default (1-2, 1,200+ apart)"},{id:"far",name:"One town per line",set:{"mapGen.line.towns.minGapTiles":2e3,"mapGen.line.towns.count":"[1,1]"}}],Lv=["outcomes","length","lootCarried","lootLeft","banked","aboard"],qv="done",Hv="Keep the default (towns 1,200+ tiles apart) for now (Devlin, PR #47 playtest), especially as trains move to 6 cars by default.",Iv={schemaVersion:Ov,id:Cv,title:Vv,question:Av,pr:Dv,base:Mv,setups:Ev,numbers:Lv,status:qv,conclusion:Hv},Nv=1,Wv="town-witness",Gv="Boarding in town is witnessed",Bv="Committing while any car is inside a town's limits starts your heat high (the town saw you). Which start is right: the low heat band full (default), or halfway into the mid band?",Fv=92,Zv={map:"line"},Uv=[{id:"default",name:"Low band full (default)"},{id:"half-mid",name:"Halfway into the mid band",set:{"townLaw.witness.heatShare":.5}}],Kv=["outcomes","length","lootCarried","banked","spotted","thrownOff"],Jv="done",Yv="The low band seems like a good starting point for the witnesses (Devlin, PR #92 round 3, 2026-12-14). townLaw.witness.heatShare stays 0.3334.",Qv={schemaVersion:Nv,id:Wv,title:Gv,question:Bv,pr:Fv,base:Zv,setups:Uv,numbers:Kv,status:Jv,conclusion:Yv},Xv=1,e0="train-approach",t0="Warning before a train comes into view",n0="From PR #91: does the rumble and distant whistle tell you a train is coming early enough, without being annoying? Round 2 (after Devlin's first answers): two whistles at 40 and 18 tiles, a steam-whistle sound, rumble at 90%, a quiet rumble for trains on screen, edge glow off by default.",s0=91,a0={map:"line"},o0=[{id:"default",name:"Default (whistles 40 + 18, no glow)"},{id:"early",name:"Earlier (rumble 70, whistles 70 + 35)",set:{"trainApproach.triggerTiles":70,"trainApproach.whistleTiles":"[70,35]"}},{id:"glow",name:"With the edge glow",set:{"trainApproach.edgeGlow.enabled":!0}},{id:"silent-on-screen",name:"No rumble once on screen",set:{"trainApproach.onScreenVolume":0}}],r0=["outcomes","length"],i0="done",l0="Whistles at 60 and 15 tiles with the rumble from 60; edge glow stays off by default but kept as settings for later (Devlin, issue #93).",c0={schemaVersion:Xv,id:e0,title:t0,question:n0,pr:s0,base:a0,setups:o0,numbers:r0,status:i0,conclusion:l0},d0=1,h0="train-clock",u0="Train clock on the open line",m0="From PR #47 (question 2): on the open line, is the run's clock better as your train's time to the next town (next-town, heat doesn't speed it up, the run ends as the train pulls in) or as the fixed 2:30 countdown that heat drains?",p0=47,f0={map:"line"},g0=[{id:"next-town",name:"Next town (default)"},{id:"fixed",name:"Fixed countdown",preset:"fixed-clock"}],b0=["outcomes","length","timeLeft","lootCarried","lootLeft","heat"],w0="done",y0="Next-town is the way to go (Devlin, PR #47 playtest): the fixed countdown doesn't make sense on the line and gives no variability. Kept as alpha-default; the fixed-clock preset stays for comparison.",v0={schemaVersion:d0,id:h0,title:u0,question:m0,pr:p0,base:f0,setups:g0,numbers:b0,status:w0,conclusion:y0},k0=1,_0="train-length-bt06",S0="Train Length",T0="What is a good length for a train?",$0={set:{"trainMix.mode":"all-mail"},map:"line"},x0=[{id:"a",name:"3 cars",set:{"trains.mail-express.carCount":3}},{id:"b",name:"4 cars",set:{"trains.mail-express.carCount":4}},{id:"c",name:"5 cars",set:{"trains.mail-express.carCount":5}},{id:"d",name:"6 cars",set:{"trains.mail-express.carCount":6}}],z0=["outcomes","length","lootCarried","banked","lootLeft","timeLeft"],j0="done",P0="I think 6 cars is a good length for a train, we should make that the default going forward",R0={schemaVersion:k0,id:_0,title:S0,question:T0,base:$0,setups:x0,numbers:z0,status:j0,conclusion:P0},O0=1,C0="wanted-decay",V0="Wanted level decay",A0="Gate experiment 6 (PR #58): starting at wanted 3, end days with K (or die) between robberies. Should wanted go down on its own, and does the heat roll feel fair? No decay, 1 a day, or 1 after a quiet day?",D0=58,M0={map:"line"},E0=[{id:"none",name:"No decay",preset:"wanted-decay-none"},{id:"per-day",name:"1 a day",preset:"wanted-decay-per-day"},{id:"quiet",name:"1 per quiet day",preset:"wanted-decay-quiet"}],L0=["wanted","heatRoll","outcomes","banked","heat"],q0="done",H0="Automatic decay won't stay: wanted should come down by spending money in towns (Devlin, PR #58, 2026-12-10). The heat roll feels fair; a run that already gains wanted (caught, expired) no longer rolls on top.",I0={schemaVersion:O0,id:C0,title:V0,question:A0,pr:D0,base:M0,setups:E0,numbers:L0,status:q0,conclusion:H0},N0=1,W0="wanted-guards",G0="Guards per wanted level",B0="From PR #46 (question 1): wanted levels add +0/+1/+1/+2/+2/+3 guards (wanted.guardBonus). Does level 3 feel noticeably harder without being hopeless? Should levels add guards faster, or add something besides guards later?",F0=46,Z0=[{id:"save",name:"Your saved level"},{id:"w3",name:"Practice at wanted 3",preset:"wanted-3"},{id:"w5",name:"Practice at wanted 5",set:{"wanted.forceLevel":5}}],U0=["outcomes","wanted","lootCarried","banked","length"],K0="done",J0="Wanted level 3 does feel noticeably harder. It doesn't feel impossible, but you pretty much need to land a perfect landing. I was able to extract from a wanted level 5 train, just had to get lucky with the guard placement and be very sneaky.",Y0={schemaVersion:N0,id:W0,title:G0,question:B0,pr:F0,setups:Z0,numbers:U0,status:K0,conclusion:J0},Q0=1,X0="whistle-noise",e1="Whistling is heard",t1="Core loop PR: whistling for your horse (F aboard) makes a noise ring for 1.5 s, 3.75 tiles (1.25x a loot search, Devlin's round 2). Does it make the getaway tense without feeling unfair?",n1=68,s1=[{id:"default",name:"3.75 tiles (default)"},{id:"silent",name:"Before: silent",set:{"ai.noise.whistleRadiusTiles":0}},{id:"three",name:"Round 1: 3 tiles",set:{"ai.noise.whistleRadiusTiles":3}},{id:"six",name:"6 tiles",set:{"ai.noise.whistleRadiusTiles":6}}],a1=["outcomes","banked","lootLeft","heat"],o1="done",r1="The whistle ring needed to be a little larger, about 1.25x (now 3.75 tiles).",i1={schemaVersion:Q0,id:X0,title:e1,question:t1,pr:n1,setups:s1,numbers:a1,status:o1,conclusion:r1},l1=1,c1={tickRateHz:60},d1={hashEverySec:1,events:["RunStarted","RunPhaseChanged","TrainSwitched","BoardingAttempt","DamageDealt","CommandRejected","HeatChanged","RunEnded","PersistentChanged","LootPickedUp","LootRefused","LootRevealed","LootDropped","SearchCancelled","HorseWhistled","HorseArrived","HorseDeparted","HorseSideChanged","HorseBlocked","MountAttempt","LootSpilled","GuardStateChanged","PlayerSpotted","ThrownOff","FellOff","HorseBoosted","LawArrived","LawmanBoarded","LawmanSteppedOff","LawLeft","CommitDeclined","LawSawYou","ShotFired","ShotEnded","GuardHit","GuardDowned","GuardAiming","GunReloaded"]},h1={speedTilesPerSec:8,crouch:{speedScale:.25}},u1={mode:"separate"},m1={maxSpeed:14,accel:7,brake:12,dragTilesPerSec2:3,cruiseTargetRateTilesPerSec2:10,slowZoneSpeedScale:.5,waterSpeedScale:.25,turnRateDegPerSec:120,steering:"heading",throttleModel:"hold",runOffSec:3,boost:{enabled:!0,durationSec:1.5,topSpeedScale:1.4,cooldownSec:6,accelTilesPerSec2:20},shy:{enabled:!0,steer:!0,turnTicks:1,lookaheadSec:.25,minLookTiles:1.5,safeSpeedTilesPerSec:5,brakeTilesPerSec2:25}},p1={guardsEnabled:!0,guardCatch:"heat-only",patrolSpeedTilesPerSec:1.5,patrolPauseSec:1.5,chaseSpeedTilesPerSec:4,turnRateDegPerSec:240,sight:{rangeTiles:10,ledgeRangeTiles:30,coneHalfAngleDeg:55,crouchCoverMin:.25},noise:{walkRadiusTiles:1.5,runRadiusTiles:5,crouchRadiusTiles:1,searchRadiusTiles:3,stumbleRadiusTiles:5,whistleRadiusTiles:3.75,whistleSec:1.5},matchPlayerSpeed:{outside:!0,inside:!1,scale:1},alertAfterSec:1,calmSec:4,alertCalmSec:6,loseSightSec:3,catchRangeTiles:.8,thrownOffLootShare:1,thrownOffDamageFraction:.35,fellLootShare:.5,roofFallLootShare:1,suspiciousStepOutside:!0,suspiciousApproach:!0,heatGuards:{enabled:!0,sightBonusTiles:[0,2,4],calmBonusSec:[0,1,2],searchBonusSec:[0,1,2],hearingScale:[1,1.15,1.3],chaseBonusTilesPerSec:[0,.5,1],roundsBonusShare:[0,.25,.5]},guardMemory:{enabled:!0,sightBonusTiles:5,hearingScale:1.25},search:{enabled:!0,whenSuspicious:!0,distractions:!0,lookAroundSec:5,reachTimeoutSec:10,radiusTiles:12,maxSpots:5,peekSec:.75,afterSearch:"sweep",sweepTurnRateDegPerSec:30,sweepSec:2.5,speedTilesPerSec:2.5,places:{doors:!0,gaps:!0,cover:!0}},rounds:{share:.5,reachCars:1,walkerChance:.5,pauseSec:8,walkerSpeedTilesPerSec:1.5},talk:{enabled:!0,rangeTiles:2.5,durationSec:8,cooldownSec:20,sightScale:.25}},f1={ledges:!0,platformDepthTiles:.5,couplingGapTiles:1,gangwayWidthTiles:3,ledgeWidthTiles:.1,seeThroughDoorways:!0,platformSpeedTilesPerSec:4,ledgeSpeedTilesPerSec:1.2,platformNoise:1,ledgeNoiseRadiusTiles:1.5,scrape:{glanceTiles:.3,knockOff:!0,closeDoors:!1},roof:{enabled:!0,ladderEnds:"both",ladderCarShare:.67,ladderRow:1,ladderReachTiles:1,climbSec:1,sideLadder:{end:"either",fromEndTiles:[2,5],perTrain:1},climbSafeShare:.3,speedTilesPerSec:5,noise:{walkRadiusTiles:3,runRadiusTiles:6,crouchRadiusTiles:1.5,landRadiusTiles:8,landSec:1},edgeSeenTiles:1.5,crouchEdgeSeenTiles:.5,guardSightTiles:30,guardsClimb:!0,guardJump:{enabled:!0,shortShare:.25},dropStumbleSec:.6,jump:{airSec:.5,pushTiles:.75,liftTiles:.6},fallAlert:{enabled:!0,cars:1,checkSec:8,landedCar:!0},slip:{enabled:!0,thresholdTilesPerSec2:.9,slideTilesPerSec:3,leanSec:.3,cooldownSec:1,guards:!0,guardCatchSec:.8},hatch:{cars:"prize",share:.5,climbSec:1.5,reachTiles:1}}},g1={rangeTiles:12,timerSec:2,closeRangeTiles:4,promptSwitch:!0,switchTimerSec:3,cancelInPlace:!0,switchRangeTiles:30,autoSwitch:!1,autoSwitchMarginTiles:4},b1={rangeTiles:2,speedToleranceTilesPerSec:2,meter:{sweepPeriodSec:1.3,matchedSweepPeriodSec:1.85,zoneWidths:[.03,.15]},failure:{stunSec:1.5,damageFraction:.15,horseSpeedScale:.5},landing:{stumbleSec:1.5,stumbleSpeedScale:.33,goodStumbleInTiles:2},targets:{doors:!0,platforms:"caboose",sideLadders:!0},ladderPerfectOnly:!0,doorPeek:{enabled:!0,rangeTiles:6,coneHalfAngleDeg:60,sightTiles:10,nearOpeningTiles:2.5}},w1={max:100,scope:"day"},y1={mode:"day",trainsPerDay:0,days:0,tickets:[],seedPerLife:!0,resumeOnReload:!0},v1={clock:!1,lengthSec:720,duskSec:120,nightGraceSec:60,nightLossShare:.5,dawnHour:6,nightfallHour:20,campTimelapseSec:4,nightSkipSec:600,lastTrain:{enabled:!0,lootMult:1.5,extraGuards:1,startHeat:10}},k1={cashWeight:1,perRobbery:0,perDay:0},_1={show:!0,nameSet:"western"},S1={damageFraction:.45,obstacleDamageFraction:.05,scrapeDamageFraction:.01,minImpactTilesPerSec:2,fullImpactTilesPerSec:8,offRunMinImpactTilesPerSec:6,cooldownSec:1,obstacleCanKill:!1},T1={quickRetry:!0,quickRetryGapTiles:60,debugHeatStep:10,initialLifetimeEarned:null,edgeGuards:!1,endDayKey:!0,startAboard:!1},$1={arrivalDelaySec:[5,20],paceWindowSec:10,rewhistleCooldownSec:5,laneOffsetTiles:2,dropBackSec:3,alongsideRangeTiles:3,mountRangeTiles:4,doorReachTiles:1.5,meter:{sweepPeriodSec:1.85,zoneWidths:[.03,.15]},mountSpill:"share",spillShare:.3,stuckSec:3,passThroughBeyondTiles:30,goodMountStunSec:1,paceClockRangeTiles:5,paceResetTiles:10,mudSpeedScale:.75,unstick:"off"},x1={enabled:!0,startsAt:"commit",scale:1,graceSec:3,trainClock:"fixed-countdown",townClock:{enabled:!1,from:"last-car",minSec:30,near:"refuse"}},z1={enabled:!0,limitsBeforeTiles:60,limitsAfterTiles:120,yardTailTiles:200,yardSpeedTilesPerSec:3.5,easeTiles:60,walkTilesPerSec:1.75,outsideSeenSec:2.5,quietAfterSec:60,boardAt:[0,0,.5],boardAtByHeatBand:[[],[],[]],fromBackByHeatBand:[0,0,1],pauseSec:2,catchEndsRun:!0,witness:{heatShare:.3334},promptOnlyInLimits:!0},j1={maxHeat:100,bandEdgeShares:[.3333,.6667],sources:{shotFired:2,alarmRaised:15,playerSpotted:5,actorKilled:8,lootTaken:2},lootHeatScale:1,boardingResistanceAt:null},P1={densityScale:1,prizePlacement:"guarded",prize:{searchTimeScale:2.7,searchNoiseTiles:6}},R1={"mail-express":{name:"Mail Express",route:"main",speedTilesPerSec:9,engine:"engine",carType:"mail-car",carCount:5,caboose:"caboose",cabooseShare:.2,cabooseEarly:{share:.8,untilEarned:2e3},requireSideDoors:"both",countdown:{baseSec:150},loot:{table:"mail-small-items",density:.6},guards:{base:0,perCar:.67,perWantedLevel:0,cabooseChance:.3},verbs:["search"]},blank:{name:"Blank train",route:"main",speedTilesPerSec:9,engine:"engine",carType:"blank-car",carCount:5,caboose:"caboose",cabooseShare:.2,cabooseEarly:{share:.8,untilEarned:2e3},requireSideDoors:"both",countdown:{baseSec:150},verbs:[]}},O1={mode:"map",mailTrain:"mail-express",blankTrain:"blank",trainCount:3,blankShare:0},C1={limitEnabled:!0,slowdownEnabled:!0,maxWeight:10,maxItems:20,slowdownFromWeight:6,minSpeedScale:.5,prizeSpeedScale:.7},V1={search:{searchTimeSec:1.2,hiddenSearchTimeSec:1.8,timeScale:1,walkSpeedScale:.3,cancelRangeTiles:1.5,reachTiles:1.2,hiddenLoot:!0},throw:{perRun:2,rangeTiles:9,noiseRadiusTiles:6,checkSec:6,overFurniture:!0}},A1={enabled:!1,player:{startHand:"rock",rounds:6,spareRounds:12,drawSec:.8,shotGapSec:.35,reloadSec:3,spreadDeg:3,runSpreadDeg:9},shot:{speedTilesPerSec:30,rangeTiles:12,hearTiles:15,restOfTrain:{remember:!0,respond:"none"},hitRadiusTiles:.4},guards:{alertOnDrawnGun:!0,hitPoints:2,atHeatBand:2,afterPlayerFires:!0,rangeTiles:9,aimSec:.6,cooldownSec:1.6,damage:15,spreadDeg:6}},D1={showTrainNames:!1,showTownEta:!1,lootTotalSec:4,stretchBannerSec:4,stretchSigns:!0,stretchZoom:"auto",stretchZoomOut:{flats:.35,broken:.6,river:.6,mesa:.7,timber:.8},stretchZoomEaseSec:4,summaryDelaySec:3.5,lostLootSec:3.5,peekNextCar:{enabled:!0,rangeTiles:9,coneMarginTiles:4,matchGuardSight:!0}},M1={scoutZoomOnlyStill:!0,ridingMinZoom:.45,stillTilesPerSec:.5},E1={volume:1,tickVolume:.6,tickEverySec:30,finalCountdownSec:30,finalTickEverySec:1},L1={sound:!0,volume:.9,rumbleVolume:1,whistleVolume:1,triggerTiles:60,whistle:!0,whistleTiles:[60,15],edgeGlow:{enabled:!1,startTiles:40,far:{scale:.6,opacity:.45,pulseHz:1.6},near:{scale:1,opacity:1,pulseHz:1.6}},holdSec:1.5,onScreenVolume:.15},q1={maxLevel:5,guardBonus:[0,1,1,2,2,3],forceLevel:null,perThrowOff:1,perHeatRoll:1,heatRollStacks:!1,decay:"per-day",decayPerDay:1,practiceMoves:!1,lootBonusPerLevel:.25},H1={died:{bankRunLoot:!1,wantedDelta:0,bankLossFraction:0,reset:[],heatRoll:!0},cancelled:{bankRunLoot:!1,wantedDelta:0,heatRoll:!0},expired:{bankRunLoot:!1,wantedDelta:1,heatRoll:!0},extracted:{bankRunLoot:!0,wantedDelta:0,heatRoll:!0},cashedOut:{bankRunLoot:!0,wantedDelta:0,heatRoll:!0},caught:{bankRunLoot:!0,wantedDelta:0,heatRoll:!0}},I1={atCamp:!0,campHoldSec:3,campStopSpeedTilesPerSec:1,campLeaveTiles:10,campDistanceTiles:60,campDistancePerWantedTiles:10,coverDistanceScale:.5,coverRadiusTiles:3,coverMinTiles:6,campGroundRadiusTiles:2,trainSightTiles:40,crashSpillShare:.25,crashSpillMinImpactTilesPerSec:6,campStash:!0,campFee:100,campFeePerWanted:50,campFeeMaxShare:.25,campHeals:!1,stageHome:!0,stageTownTiles:30},N1={enabled:!0,closeDoors:!0,closeDoorsOnThrownOff:!0,shutDoorsEndRun:!0,doorsReopenSec:0},it={schemaVersion:l1,sim:c1,logging:d1,player:h1,world:u1,horse:m1,ai:p1,outside:f1,commit:g1,boarding:b1,health:w1,life:y1,day:v1,score:k1,poster:_1,collision:S1,playtest:T1,extraction:$1,countdown:x1,townLaw:z1,heat:j1,loot:P1,trains:R1,trainMix:O1,carry:C1,verbs:V1,combat:A1,hud:D1,camera:M1,audio:E1,trainApproach:L1,wanted:q1,outcomePolicy:H1,bank:I1,cashOut:N1},W1=1,G1=[{id:"floor",blocksMove:!1,blocksSight:!1,cover:0,noise:1,colour:"#8a6a4a"},{id:"wall",blocksMove:!0,blocksSight:!0,cover:1,colour:"#4a3022"},{id:"door",blocksMove:!1,blocksSight:!0,cover:0,noise:1.5,opensOnInteract:!0,colour:"#e8c872"},{id:"window",blocksMove:!0,blocksSight:!1,cover:0,shootThrough:!0,colour:"#9fd3e8"},{id:"crate-stack",blocksMove:!0,blocksSight:!1,cover:.5,colour:"#b08850"},{id:"barrel",blocksMove:!0,blocksSight:!1,cover:.4,colour:"#6e4426"},{id:"bench",blocksMove:!1,blocksSight:!1,cover:.25,noise:1,colour:"#a07a52"},{id:"rug",blocksMove:!1,blocksSight:!1,cover:0,noise:.5,colour:"#8a3a4a"},{id:"creaky-boards",blocksMove:!1,blocksSight:!1,cover:0,noise:2,colour:"#6a5038"}],B1={schemaVersion:W1,cellTypes:G1},F1=1,Z1={letter:{name:"Letter",value:5,weight:.1,category:"mail",slotTags:["small"],searchTimeSec:.8,heat:1},"cash-bundle":{name:"Cash bundle",value:40,weight:.2,category:"cash",slotTags:["small"],heat:5},"jewellery-pouch":{name:"Jewellery pouch",value:75,weight:.3,category:"valuables",slotTags:["small"],heat:8},parcel:{name:"Parcel",value:20,weight:.5,category:"mail",slotTags:["small"],heat:2},"registered-mail-sack":{name:"Registered mail sack",value:250,weight:4,category:"prize",slotTags:["large"],searchTimeSec:2.2,heat:12},strongbox:{name:"Strongbox",value:450,weight:6,category:"prize",slotTags:["large"],searchTimeSec:2.2,heat:18}},U1={schemaVersion:F1,items:Z1},K1=1,J1={"mail-small-items":{items:[{item:"letter",weight:40},{item:"parcel",weight:25},{item:"cash-bundle",weight:20},{item:"jewellery-pouch",weight:10}],prizes:{count:[1,2],items:[{item:"registered-mail-sack",weight:1},{item:"strongbox",weight:1}]}}},Y1={schemaVersion:K1,lootTables:J1},Q1=1,X1="tools build-cars from packages/content/cars-src/*.tmj; do not edit by hand, run npm run cars",ek={"blank-car":{carType:"blank-car",size:{cols:28,rows:7},legend:["floor","wall","door"],cells:[[13,1],[2,2],[14,1],[26,0],[1,1],[1,2],[26,0],[2,2],[26,0],[2,2],[26,0],[1,2],[1,1],[26,0],[14,1],[2,2],[13,1]],entryPoints:[{id:"side-left",side:"left",cell:[13,0]},{id:"side-right",side:"right",cell:[13,6]},{id:"front",side:"front",cell:[0,3]},{id:"rear",side:"rear",cell:[27,3]}],lootSlots:[],guardSpawns:[],patrols:{},roofAccess:[],corridor:!1,source:{file:"blank-car.tmj",hash:"1e0fec6c"}},caboose:{carType:"caboose",size:{cols:12,rows:7},legend:["floor","wall","door","window","barrel","bench","rug"],cells:[[4,1],[1,3],[2,1],[1,3],[5,1],[1,5],[6,0],[1,4],[2,0],[1,1],[1,2],[10,0],[2,2],[10,0],[2,2],[10,0],[1,2],[1,1],[1,5],[3,0],[1,6],[5,0],[5,1],[1,3],[2,1],[1,3],[4,1]],entryPoints:[{id:"front",side:"front",cell:[0,3]},{id:"rear",side:"rear",cell:[11,3]}],lootSlots:[{cell:[2,2],tags:["small"]},{cell:[9,1],tags:["small"]},{cell:[6,3],tags:["small"]},{cell:[9,4],tags:["small","hidden"]}],guardSpawns:[{cell:[5,3],facing:"right",patrol:"rear-watch"}],patrols:{"rear-watch":[[5,3],[6,3],[7,3],[8,3],[9,3],[10,3]]},roofAccess:[],corridor:!1,source:{file:"caboose.tmj",hash:"30bbdba7"}},engine:{carType:"engine",size:{cols:16,rows:7},legend:["floor","wall","door","bench"],cells:[[25,1],[5,0],[1,3],[10,1],[6,0],[1,2],[9,1],[6,0],[1,2],[9,1],[6,0],[1,2],[9,1],[5,0],[1,3],[17,1]],entryPoints:[{id:"rear",side:"rear",cell:[15,3]}],lootSlots:[],guardSpawns:[],patrols:{},roofAccess:[],corridor:!1,source:{file:"engine.tmj",hash:"65479517"}},"mail-car-a":{carType:"mail-car",size:{cols:28,rows:7},legend:["floor","wall","door","window","crate-stack","barrel","bench","rug","creaky-boards"],cells:[[2,1],[1,3],[4,1],[1,3],[5,1],[2,2],[5,1],[1,3],[4,1],[1,3],[3,1],[1,4],[3,0],[1,6],[14,0],[1,6],[5,0],[1,4],[1,1],[1,2],[3,0],[4,4],[3,0],[2,6],[4,0],[2,6],[2,0],[4,4],[2,0],[2,2],[2,0],[1,5],[4,4],[13,0],[4,4],[1,5],[1,0],[2,2],[11,0],[2,6],[4,0],[2,6],[7,0],[1,2],[1,1],[1,8],[5,0],[1,4],[2,0],[1,7],[8,0],[1,7],[2,0],[1,4],[3,0],[1,5],[3,1],[1,3],[4,1],[1,3],[5,1],[2,2],[5,1],[1,3],[4,1],[1,3],[2,1]],entryPoints:[{id:"side-left",side:"left",cell:[13,0]},{id:"side-right",side:"right",cell:[13,6]},{id:"front",side:"front",cell:[0,3]},{id:"rear",side:"rear",cell:[27,3]}],lootSlots:[{cell:[2,1],tags:["small"]},{cell:[9,2],tags:["small"]},{cell:[26,2],tags:["small"]},{cell:[13,3],tags:["small"]},{cell:[4,5],tags:["small","hidden"]},{cell:[18,5],tags:["small"]},{cell:[24,4],tags:["large"]}],guardSpawns:[{cell:[14,1],facing:"left",patrol:"top"},{cell:[14,4],facing:"right",patrol:"bottom"}],patrols:{top:[[2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1],[9,1],[10,1],[11,1],[12,1],[13,1],[14,1],[15,1],[16,1],[17,1],[18,1],[19,1],[20,1],[21,1],[22,1],[23,1],[24,1],[25,1]],bottom:[[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[11,4],[12,4],[13,4],[14,4],[15,4],[16,4],[17,4],[18,4],[19,4],[20,4],[21,4],[22,4],[23,4],[24,4],[25,4]]},roofAccess:[],corridor:!1,source:{file:"mail-car-a.tmj",hash:"a06dc032"}},"mail-car-b":{carType:"mail-car",size:{cols:28,rows:7},legend:["floor","wall","door","crate-stack","barrel","rug","creaky-boards"],cells:[[9,1],[2,2],[18,1],[2,0],[1,3],[4,0],[1,3],[5,0],[1,3],[4,0],[1,3],[4,0],[1,3],[2,0],[1,1],[1,2],[2,0],[1,3],[4,0],[1,3],[5,0],[1,3],[4,0],[1,3],[4,0],[1,3],[2,0],[2,2],[2,0],[1,3],[4,0],[1,3],[2,0],[1,4],[2,0],[1,3],[4,0],[1,3],[2,0],[1,6],[1,0],[1,3],[2,0],[2,2],[26,0],[1,2],[1,1],[1,0],[1,5],[4,0],[1,4],[6,0],[1,4],[6,0],[1,5],[3,0],[1,4],[1,0],[29,1]],entryPoints:[{id:"side-left",side:"left",cell:[9,0]},{id:"front",side:"front",cell:[0,3]},{id:"rear",side:"rear",cell:[27,3]}],lootSlots:[{cell:[1,1],tags:["small"]},{cell:[6,1],tags:["small","hidden"]},{cell:[11,1],tags:["small"]},{cell:[17,1],tags:["small"]},{cell:[22,2],tags:["small","hidden"]},{cell:[26,1],tags:["small"]},{cell:[12,5],tags:["large"]}],guardSpawns:[{cell:[16,4],facing:"left",patrol:"aisle"}],patrols:{aisle:[[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[11,4],[12,4],[13,4],[14,4],[15,4],[16,4],[17,4],[18,4],[19,4],[20,4],[21,4],[22,4],[23,4],[24,4],[25,4]]},roofAccess:[],corridor:!1,source:{file:"mail-car-b.tmj",hash:"797768f8"}},"mail-car-c":{carType:"mail-car",size:{cols:28,rows:7},legend:["floor","wall","door","window","crate-stack","barrel","bench","creaky-boards"],cells:[[4,1],[1,3],[5,1],[1,3],[5,1],[1,3],[5,1],[1,3],[6,1],[1,0],[1,5],[2,0],[2,6],[2,0],[1,5],[3,0],[2,6],[3,0],[1,5],[2,0],[2,6],[2,0],[1,5],[1,0],[1,1],[1,2],[26,0],[2,2],[5,0],[2,7],[4,0],[4,4],[4,0],[2,7],[5,0],[2,2],[26,0],[1,2],[1,1],[1,0],[1,5],[2,0],[2,6],[2,0],[1,5],[3,0],[2,6],[3,0],[1,5],[2,0],[2,6],[2,0],[1,5],[1,0],[5,1],[1,3],[5,1],[1,3],[5,1],[1,3],[5,1],[1,3],[5,1]],entryPoints:[{id:"front",side:"front",cell:[0,3]},{id:"rear",side:"rear",cell:[27,3]}],lootSlots:[{cell:[1,1],tags:["small"]},{cell:[8,1],tags:["small"]},{cell:[16,1],tags:["small","hidden"]},{cell:[13,2],tags:["small"]},{cell:[14,4],tags:["large"]},{cell:[10,5],tags:["small"]},{cell:[26,5],tags:["small","hidden"]}],guardSpawns:[{cell:[9,2],facing:"right",patrol:"loop"},{cell:[18,4],facing:"left"}],patrols:{loop:[[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2],[10,2],[11,2],[12,2],[13,2],[14,2],[15,2],[16,2],[17,2],[18,2],[19,2],[20,2],[21,2],[22,2],[23,2],[24,2],[25,2],[25,3],[25,4],[24,4],[23,4],[22,4],[21,4],[20,4],[19,4],[18,4],[17,4],[16,4],[15,4],[14,4],[13,4],[12,4],[11,4],[10,4],[9,4],[8,4],[7,4],[6,4],[5,4],[4,4],[3,4],[2,4],[2,3],[2,2]]},roofAccess:[],corridor:!1,source:{file:"mail-car-c.tmj",hash:"26dea0ea"}},"mail-car-d":{carType:"mail-car",size:{cols:28,rows:7},legend:["floor","wall","door","window","crate-stack","barrel","bench","rug","creaky-boards"],cells:[[1,1],[6,3],[6,1],[2,2],[6,1],[6,3],[2,1],[1,4],[24,0],[1,6],[1,1],[1,2],[4,0],[2,4],[4,0],[2,6],[4,0],[2,6],[4,0],[2,4],[2,0],[2,2],[2,0],[1,5],[1,0],[2,4],[15,0],[1,8],[2,4],[2,0],[2,2],[11,0],[2,6],[4,0],[2,6],[7,0],[1,2],[1,1],[1,0],[1,7],[18,0],[1,7],[4,0],[1,5],[2,1],[6,3],[6,1],[2,2],[6,1],[6,3],[1,1]],entryPoints:[{id:"side-left",side:"left",cell:[13,0]},{id:"side-right",side:"right",cell:[13,6]},{id:"front",side:"front",cell:[0,3]},{id:"rear",side:"rear",cell:[27,3]}],lootSlots:[{cell:[2,1],tags:["small"]},{cell:[8,2],tags:["small"]},{cell:[13,3],tags:["small"]},{cell:[20,1],tags:["small"]},{cell:[25,3],tags:["small"]},{cell:[3,5],tags:["small","hidden"]},{cell:[24,4],tags:["large"]}],guardSpawns:[{cell:[14,1],facing:"left",patrol:"top"},{cell:[14,4],facing:"right",patrol:"bottom"}],patrols:{top:[[2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1],[9,1],[10,1],[11,1],[12,1],[13,1],[14,1],[15,1],[16,1],[17,1],[18,1],[19,1],[20,1],[21,1],[22,1],[23,1],[24,1],[25,1]],bottom:[[3,5],[4,5],[5,5],[6,5],[7,5],[8,5],[9,5],[10,5],[11,5],[12,5],[13,5],[14,5],[15,5],[16,5],[17,5],[18,5],[19,5],[20,5],[21,5],[22,5],[23,5],[24,5],[25,5]]},roofAccess:[],corridor:!1,source:{file:"mail-car-d.tmj",hash:"2e2c4924"}},"mail-car-e":{carType:"mail-car",size:{cols:28,rows:7},legend:["floor","wall","door","window","crate-stack","barrel","bench","rug","creaky-boards"],cells:[[1,1],[10,3],[4,1],[10,3],[4,1],[1,6],[7,0],[1,5],[10,0],[1,5],[5,0],[1,8],[1,1],[1,2],[3,0],[3,4],[9,0],[3,4],[8,0],[2,2],[3,0],[3,4],[4,0],[2,6],[3,0],[3,4],[4,0],[2,6],[2,0],[2,2],[26,0],[1,2],[1,1],[1,0],[1,7],[5,0],[1,5],[9,0],[1,7],[5,0],[1,5],[2,0],[2,1],[8,3],[2,2],[4,1],[10,3],[3,1]],entryPoints:[{id:"side-right",side:"right",cell:[9,6]},{id:"front",side:"front",cell:[0,3]},{id:"rear",side:"rear",cell:[27,3]}],lootSlots:[{cell:[2,1],tags:["small"]},{cell:[8,2],tags:["small"]},{cell:[13,2],tags:["small"]},{cell:[20,3],tags:["small"]},{cell:[26,2],tags:["small","hidden"]},{cell:[5,5],tags:["small"]},{cell:[14,4],tags:["large"]}],guardSpawns:[{cell:[12,4],facing:"left",patrol:"aisle"},{cell:[22,1],facing:"right"}],patrols:{aisle:[[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4],[11,4],[12,4],[13,4],[14,4],[15,4],[16,4],[17,4],[18,4],[19,4],[20,4],[21,4],[22,4],[23,4],[24,4],[25,4]]},roofAccess:[],corridor:!1,source:{file:"mail-car-e.tmj",hash:"2ef07a90"}},"small-blank-car":{carType:"small-blank-car",size:{cols:16,rows:6},legend:["floor","wall","door"],cells:[[7,1],[2,2],[8,1],[14,0],[1,1],[1,2],[14,0],[2,2],[14,0],[1,2],[1,1],[14,0],[8,1],[2,2],[7,1]],entryPoints:[{id:"side-left",side:"left",cell:[7,0]},{id:"side-right",side:"right",cell:[7,5]},{id:"front",side:"front",cell:[0,2]},{id:"rear",side:"rear",cell:[15,2]}],lootSlots:[],guardSpawns:[],patrols:{},roofAccess:[],corridor:!1,source:{file:"small-blank-car.tmj",hash:"c80ec1e7"}},"small-caboose":{carType:"caboose",size:{cols:12,rows:6},legend:["floor","wall","door","window","barrel","bench","rug"],cells:[[4,1],[1,3],[2,1],[1,3],[5,1],[1,5],[6,0],[1,4],[2,0],[1,1],[1,2],[10,0],[2,2],[10,0],[1,2],[1,1],[1,5],[3,0],[1,6],[5,0],[5,1],[1,3],[2,1],[1,3],[4,1]],entryPoints:[{id:"front",side:"front",cell:[0,2]},{id:"rear",side:"rear",cell:[11,2]}],lootSlots:[{cell:[2,2],tags:["small"]},{cell:[9,1],tags:["small"]},{cell:[6,3],tags:["small"]},{cell:[10,4],tags:["small","hidden"]}],guardSpawns:[{cell:[5,2],facing:"right",patrol:"rear-watch"}],patrols:{"rear-watch":[[5,2],[6,2],[7,2],[8,2],[9,2],[10,2]]},roofAccess:[],corridor:!1,source:{file:"small-caboose.tmj",hash:"8e4ecabe"}},"small-engine":{carType:"engine",size:{cols:16,rows:6},legend:["floor","wall","door","bench"],cells:[[25,1],[5,0],[1,3],[10,1],[6,0],[1,2],[9,1],[6,0],[1,2],[9,1],[5,0],[1,3],[17,1]],entryPoints:[{id:"rear",side:"rear",cell:[15,2]}],lootSlots:[],guardSpawns:[],patrols:{},roofAccess:[],corridor:!1,source:{file:"small-engine.tmj",hash:"ed6339e0"}},"small-mail-car-a":{carType:"small-mail-car",size:{cols:16,rows:6},legend:["floor","wall","door","window","crate-stack","barrel","bench"],cells:[[2,1],[1,3],[4,1],[2,2],[4,1],[1,3],[3,1],[2,0],[1,4],[8,0],[1,4],[2,0],[1,1],[1,2],[4,0],[2,6],[2,0],[2,6],[4,0],[2,2],[14,0],[1,2],[1,1],[1,0],[1,5],[9,0],[2,4],[1,0],[3,1],[1,3],[4,1],[2,2],[4,1],[1,3],[2,1]],entryPoints:[{id:"side-left",side:"left",cell:[7,0]},{id:"side-right",side:"right",cell:[7,5]},{id:"front",side:"front",cell:[0,2]},{id:"rear",side:"rear",cell:[15,2]}],lootSlots:[{cell:[1,1],tags:["small"]},{cell:[8,1],tags:["small"]},{cell:[14,1],tags:["small"]},{cell:[5,2],tags:["small"]},{cell:[10,2],tags:["small"]},{cell:[6,3],tags:["small","hidden"]},{cell:[1,4],tags:["small","hidden"]},{cell:[11,4],tags:["large"]}],guardSpawns:[{cell:[8,3],facing:"left",patrol:"aisle"}],patrols:{aisle:[[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[8,3],[9,3],[10,3],[11,3],[12,3],[13,3]]},roofAccess:[],corridor:!1,source:{file:"small-mail-car-a.tmj",hash:"35a7219a"}},"small-mail-car-b":{carType:"small-mail-car",size:{cols:16,rows:6},legend:["floor","wall","door","crate-stack","barrel","rug","creaky-boards"],cells:[[5,1],[2,2],[10,1],[3,0],[1,3],[3,0],[1,3],[3,0],[1,3],[2,0],[1,1],[1,2],[3,0],[1,3],[3,0],[1,3],[3,0],[1,3],[2,0],[2,2],[14,0],[1,2],[1,1],[1,0],[1,5],[1,0],[1,3],[1,0],[1,6],[1,0],[1,3],[3,0],[1,3],[1,4],[1,0],[17,1]],entryPoints:[{id:"side-left",side:"left",cell:[5,0]},{id:"front",side:"front",cell:[0,2]},{id:"rear",side:"rear",cell:[15,2]}],lootSlots:[{cell:[3,1],tags:["small"]},{cell:[7,1],tags:["small","hidden"]},{cell:[13,1],tags:["small"]},{cell:[11,2],tags:["small"]},{cell:[1,4],tags:["small"]},{cell:[5,4],tags:["small"]},{cell:[9,4],tags:["large"]},{cell:[14,4],tags:["small","hidden"]}],guardSpawns:[{cell:[10,3],facing:"left"}],patrols:{},roofAccess:[],corridor:!1,source:{file:"small-mail-car-b.tmj",hash:"38c98a1c"}},"small-mail-car-c":{carType:"small-mail-car",size:{cols:16,rows:6},legend:["floor","wall","door","window","crate-stack","barrel","bench","rug","creaky-boards"],cells:[[4,1],[1,3],[6,1],[1,3],[5,1],[1,0],[1,5],[4,0],[2,6],[4,0],[1,5],[1,0],[1,1],[1,2],[14,0],[2,2],[6,0],[2,8],[6,0],[1,2],[1,1],[1,0],[2,4],[1,0],[1,7],[1,0],[2,6],[1,0],[1,7],[1,0],[2,4],[1,0],[5,1],[1,3],[6,1],[1,3],[4,1]],entryPoints:[{id:"front",side:"front",cell:[0,2]},{id:"rear",side:"rear",cell:[15,2]}],lootSlots:[{cell:[1,1],tags:["small"]},{cell:[5,1],tags:["small"]},{cell:[10,1],tags:["small","hidden"]},{cell:[14,1],tags:["small"]},{cell:[6,3],tags:["small"]},{cell:[4,4],tags:["large"]},{cell:[11,4],tags:["small","hidden"]}],guardSpawns:[{cell:[8,2],facing:"right",patrol:"aisle"}],patrols:{aisle:[[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2],[10,2],[11,2],[12,2],[13,2]]},roofAccess:[],corridor:!1,source:{file:"small-mail-car-c.tmj",hash:"bbb29c39"}}},tk={schemaVersion:Q1,generatedBy:X1,cars:ek},nk=`import { z } from 'zod';
import { CarTemplateSchema, CellTypeSchema, ItemSchema, LootTableSchema } from './catalogs';

// Keys carry their unit in the name (Sec, Tiles, PerSec, Deg). The resolve step
// derives tick-based values from those suffixes; see derive.ts.

const positive = z.number().positive();
/** A zoom (0.25 to 3) a stretch lets the iso view zoom out to (G10a). */
const zoomOut = z.number().min(0.25).max(3);
const fraction = z.number().min(0).max(1);
/** One value per heat band: low, mid, high. */
const band = (n: z.ZodNumber) => z.tuple([n, n, n]);

export const GameSchema = z.object({
  schemaVersion: z.literal(1),
  sim: z.object({
    /** Simulation steps per second; every Sec value in this file is turned into ticks at this rate. */
    tickRateHz: z.number().int().positive(),
  }).strict(),
  logging: z.object({
    /** How often the command log writes a state hash line, so a replay can check it stays in step. */
    hashEverySec: positive,
    /** Event allowlist for the events log. */
    events: z.array(z.string()),
  }).strict(),
  player: z.object({
    /** The player's running speed aboard a car (walking is half). */
    speedTilesPerSec: positive,
    /** Crouching aboard (C). */
    crouch: z.object({
      /** The one speed you creep at, as a share of speedTilesPerSec (running; walking is half), whatever the move axes say. */
      speedScale: z.number().gt(0).max(1),
    }).strict(),
  }).strict(),
  commit: z.object({
    /** A free train this close (nearest car body) brings up the commit prompt, and E commits. */
    rangeTiles: positive,
    /** Staying in range of the same train this long commits with no key (the prompt shows a filling bar). Missing or null (\`?set=commit.timerSec=null\`): only E commits; 0: at once. */
    timerSec: z.number().min(0).nullable().optional(),
    /** Riding this close to the prompted train commits at once. Missing or null: off. */
    closeRangeTiles: positive.nullable().optional(),
    /** During a run that can still switch, another free train in \`rangeTiles\` gets the same prompt (Tab, timer, close range) to switch to it. */
    promptSwitch: z.boolean(),
    /** The switch prompt's timer, like \`timerSec\` for committing. Missing or null: only Tab and the close range switch. */
    switchTimerSec: z.number().min(0).nullable().optional(),
    /** Esc while still on the horse ends the run where you are instead of back at the spawn. */
    cancelInPlace: z.boolean(),
    /** Switching the run to another train (Tab) needs it within this distance, nearest car body. */
    switchRangeTiles: positive,
    /** trainSwitch variant group \`auto\`: during a run, riding closer to another free train in \`rangeTiles\` moves the run to it. */
    autoSwitch: z.boolean(),
    /** Auto switching needs the other train this much closer than the committed one, so the run does not flip back and forth. */
    autoSwitchMarginTiles: positive,
  }).strict(),
  boarding: z.object({
    /** The boarding meter shows when the horse is this close to a side door of the committed train. */
    rangeTiles: positive,
    /** The horse's speed within this much of the train's counts as matched (the slower, easier meter). */
    speedToleranceTilesPerSec: positive,
    meter: z.object({
      /** One full back and forth while in range but not speed matched: fast, so a mismatched jump is a long shot. */
      sweepPeriodSec: positive,
      /** One full back and forth while in range and speed matched: slower, the intended way on. */
      matchedSweepPeriodSec: positive,
      /** Perfect and good zone widths as fractions of the meter track. */
      zoneWidths: z.tuple([fraction, fraction]),
    }).strict().refine((m) => m.zoneWidths[0] <= m.zoneWidths[1], { message: 'perfect zone must not be wider than good zone', path: ['zoneWidths'] }),
    failure: z.object({
      /** A failed jump stuns you on the horse this long: no steering or throttle. */
      stunSec: z.number().min(0),
      /** Health lost by a failed jump, as a fraction of max. */
      damageFraction: fraction,
      /** The horse's speed is scaled by this when a jump fails, and held there during the stun. */
      horseSpeedScale: fraction,
    }).strict(),
    /**
     * A good landing stumbles: walk speed is scaled for a moment after boarding, and the player
     * staggers \`goodStumbleInTiles\` in from the door, out in the open. A perfect landing stays in the doorway.
     */
    landing: z.object({
      /** How long the stumble after a good landing lasts. */
      stumbleSec: z.number().min(0),
      /** Walk speed during the stumble, as a share of normal. */
      stumbleSpeedScale: fraction,
      /** How far in from the door a good landing staggers you. */
      goodStumbleInTiles: z.number().min(0),
    }).strict(),
    /**
     * Where a jump from the horse can land (issue #60): side doors; end platforms (\`caboose\` is only
     * the caboose's rear platform, when the train has one, Devlin PR #65; \`train-end\` the last car's
     * rear platform whatever it is; \`all\` every platform but the engine's front); and the
     * side ladders up to the roof (\`outside.roof.sideLadder\`, needs the roof on). The jump goes to the
     * nearest one on the side you ride. A side ladder only takes the perfect zone with \`ladderPerfectOnly\`.
     */
    targets: z.object({
      /** Side doors take a jump (off: only the platform and ladder). */
      doors: z.boolean(),
      /** Which end platforms take a jump: \`caboose\`, \`train-end\`, \`all\` or \`none\`. */
      platforms: z.enum(['none', 'caboose', 'train-end', 'all']),
      /** The side ladder takes a jump. */
      sideLadders: z.boolean(),
    }).strict(),
    /** A jump at a side ladder only lands in the meter's perfect zone (off: the door meter). */
    ladderPerfectOnly: z.boolean(),
    /**
     * Riding beside the train you committed to, you see the guards inside a car who stand in a cone
     * through a side door within \`rangeTiles\` of the horse: \`coneHalfAngleDeg\` either side of
     * straight in, up to \`sightTiles\` deep, with nothing in between. Client only.
     */
    doorPeek: z.object({
      /** See guards through a door while riding beside the train. */
      enabled: z.boolean(),
      /** How close to a door the horse must be. */
      rangeTiles: positive,
      /** How wide the cone through the door is, each side of straight in. */
      coneHalfAngleDeg: z.number().gt(0).max(90),
      /** How deep into the car the cone reaches. */
      sightTiles: positive,
      /** A guard within this many tiles of a side door on your side shows while you ride beside the train (0: off). */
      nearOpeningTiles: z.number().min(0),
    }).strict(),
  }).strict(),
  health: z.object({
    /** Full health; damage values elsewhere are fractions of this. */
    max: positive,
    /**
     * \`day\` (Devlin, 2026-10-28): one health bar for the whole day; committing doesn't refill it and
     * dying ends the day, starting the next at full health back at the spawn. \`run\`: refilled at every commit.
     */
    scope: z.enum(['day', 'run']),
  }).strict(),
  /**
   * One outlaw's life (roguelite, 2026-11-12): train < day < life. A life is the save's current
   * outlaw from their first dawn until it ends; then their wanted poster goes on the wall and a new
   * outlaw starts with bank 0 and wanted 0. Practice runs (\`wanted.forceLevel\`) never touch the life.
   */
  life: z.object({
    /** \`day\` (as before): dying only ends the day. \`permadeath\`: dying ends the outlaw's life (preset \`roguelite\`). */
    mode: z.enum(['day', 'permadeath']),
    // dev-only: dev flag the trainsPerDay and days test choices; bake release behavior.
    /** A stand-in day end before the day clock: once this many runs have ended (not cancelled, retried or practice), dusk ends the day and the next starts at full health. 0 (default): days end by making camp or dying. */
    trainsPerDay: z.number().int().min(0),
    /** Days a life lasts: when the last one ends alive (making camp, or dusk), the outlaw rides off with a poster of their own. 0: no end but death. */
    days: z.number().int().min(0),
    /**
     * Tickets out of the territory (Devlin, 2026-11-12), cheapest first (a list: set it in a preset).
     * At camp, T buys one with banked cash and the outlaw rides off alive: each is an ending of its
     * own, with its name stamped on the poster. Empty: no way out but death (or \`days\`).
     */
    tickets: z.array(z.object({
      /** Recorded on the poster and in the endings a save has reached. */
      id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase id with dashes'),
      /** Shown when buying, e.g. "Slip away quietly". */
      name: z.string().min(1),
      /** Stamped across the poster, e.g. "SLIPPED AWAY". */
      stamp: z.string().min(1),
      /** Dollars off the bank. */
      price: z.number().min(0),
    }).strict()),
    // dev-only: dev flag seedPerLife and resumeOnReload A/B choices; bake release behavior.
    /** Each new outlaw gets a new map seed (host). False keeps the same seed for every life, for A/B testing. */
    seedPerLife: z.boolean(),
    /** With \`permadeath\`, the day number, health and trains this day survive a page reload (host), so a reload is not a free heal. */
    resumeOnReload: z.boolean(),
  }).strict(),
  /**
   * G8 day clock (2026-11-12): a budget of daylight for a few trains. Dawn to nightfall takes
   * \`lengthSec\`; the last \`duskSec\` of it is dusk, when one free train near you is marked as the day's
   * last train. A run on at nightfall holds the clock until it ends (dusk waits for a robbery). After
   * nightfall nothing new can be committed to, and you have \`nightGraceSec\` to make camp, or the day
   * ends where you are and \`nightLossShare\` of the saddlebag is lost.
   */
  day: z.object({
    /** Run the day clock. Off: days end only by making camp, dying or \`life.trainsPerDay\` (as before). */
    clock: z.boolean(),
    /** Dawn to nightfall, in seconds of play. */
    lengthSec: positive,
    /** How long dusk lasts before nightfall; the last train is marked when it starts. */
    duskSec: z.number().min(0),
    /** After nightfall (and after any run on then ends), seconds to make camp before the day ends anyway. */
    nightGraceSec: z.number().min(0),
    /** Share of the saddlebag's value (and items, rounded up) lost when the grace runs out. */
    nightLossShare: fraction,
    /** The HUD clock's hour at dawn (24 h): the day's \`lengthSec\` maps onto dawnHour to nightfallHour, for timetables and train tips. */
    dawnHour: z.number().min(0).max(24),
    /** The clock's hour at nightfall (24 h), after dawnHour. */
    nightfallHour: z.number().min(0).max(30),
    /** Client: after making camp, the sun runs through dusk and night to dawn over this many seconds while the game waits. 0: no time-lapse. */
    campTimelapseSec: z.number().min(0),
    /**
     * How much train time a night skips (Devlin, PR #72: when you camp the trains should move on and
     * a new set come by, not wait where they were). Making camp, the stage home and nightfall move
     * every train not in a robbery this far along: on an open line the timetable jumps ahead and the
     * trains on the line are the ones it has there then. 0 leaves the trains where they were.
     */
    nightSkipSec: z.number().min(0),
    /** The last train at dusk: richer and better guarded, tied to the loot multiplier and heat, not the wanted level. */
    lastTrain: z.object({
      /** Mark one at dusk. */
      enabled: z.boolean(),
      /** Loot robbed off it is worth this much more (on top of the wanted bonus). */
      lootMult: z.number().min(1),
      /** Guards it gets beyond its usual count. */
      extraGuards: z.number().int().min(0),
      /** Heat a run on it starts with, so guards and the clock are sharper from the start. */
      startHeat: z.number().min(0),
    }).strict(),
  }).strict(),
  /** The life score on the poster and the top lives (host): banked cash x \`cashWeight\`, plus \`perRobbery\` per robbery that took loot, plus \`perDay\` per day begun. */
  score: z.object({
    /** Points per dollar banked during the life. */
    cashWeight: z.number().min(0),
    /** Points per robbery that got loot off the train. */
    perRobbery: z.number().min(0),
    /** Points per day the outlaw saw. */
    perDay: z.number().min(0),
  }).strict(),
  /** The wanted poster when a life ends (client). */
  poster: z.object({
    /** Show the poster when a life ends; the wall of past posters is always there. */
    show: z.boolean(),
    /** Which list of names and nicknames the outlaw's seeded name comes from. */
    nameSet: z.enum(['western']),
  }).strict(),
  /** Running into a train or blocked ground (water and the map edge never hurt). */
  collision: z.object({
    /** Health lost by a crash into a train car at fullImpactTilesPerSec or harder, as a fraction of max (collisionDamage variant group: 0 turns it off). */
    damageFraction: fraction,
    /** The same for a crash into blocked ground (rocks), kept separate so train hits can hurt more. */
    obstacleDamageFraction: fraction,
    /** Health lost by scraping a train car (any touch below minImpactTilesPerSec), as a fraction of max. Blocked ground never scrapes. */
    scrapeDamageFraction: fraction,
    /** Speed lost against a car or blocked ground from which a touch is a crash; below it a car touch is a scrape and a rock touch is free. */
    minImpactTilesPerSec: z.number().min(0),
    /** Impact at and above which a crash costs the full damageFraction; between the two it scales up from the scrape damage. */
    fullImpactTilesPerSec: z.number().min(0),
    /**
     * Off a run with \`health.scope: day\` (Devlin, 2026-10-28): a crash only hurts from this impact,
     * then costs what the same crash would on a run; slower touches and scrapes are free.
     */
    offRunMinImpactTilesPerSec: z.number().min(0),
    /** After a crash, further crashes are free for this long, so one crash costs health once. */
    cooldownSec: z.number().min(0),
    /**
     * Whether a crash into blocked ground (rocks, trees, mesas) can kill. Off (Devlin, PR #73
     * playtest: "riding into rocks does not feel like a fair death"), it leaves you at 1 health at
     * worst; train hits and guards still can.
     */
    obstacleCanKill: z.boolean(),
  }).strict().refine((c) => c.fullImpactTilesPerSec >= c.minImpactTilesPerSec, { message: 'full impact must not be below min impact', path: ['fullImpactTilesPerSec'] }),
  /** Playtest conveniences that later phases switch off. */
  playtest: z.object({
    /** R ends the run and puts the player on the horse, stopped, behind the train. */
    quickRetry: z.boolean(),
    /** How far behind the train's last car quick retry places the horse. */
    quickRetryGapTiles: positive,
    /** H raises heat by this much (cause \`debug\`), so the heat meter and drain can be playtested before loot and guards; 0 turns it off. */
    debugHeatStep: z.number().min(0),
    // dev-only: Dev flag. Playtest knob for the early-caboose odds (PR #65); drop from release presets.
    /** Initial lifetime earned for playtests; non-null runs are practice and do not save. */
    initialLifetimeEarned: z.number().int().min(0).nullable(),
    /**
     * Test setup for being seen from outside (Devlin, PR #36 playtest): the first guard stands on the
     * left ledge of its car and the second on that car's rear platform, both on watch. Preset \`roof-edge-test\`.
     */
    edgeGuards: z.boolean(),
    /** K, off a run (phase 2 M6b, G56): end the day as death does (full health, day + 1, wanted decay), as a sim command so replays match. */
    endDayKey: z.boolean(),
    /**
     * Start the first run already aboard (Devlin, PR #51 playtest): committed to the first train with
     * guards and standing in the side door of its first guarded car, so guard behaviour can be tried
     * without boarding. Preset \`start-aboard\`.
     */
    startAboard: z.boolean(),
  }).strict(),
  world: z.object({
    /** How boarding moves the player: \`separate\` (the only one built) keeps the train's own map apart from the ground; \`continuous\` is not built yet. */
    mode: z.enum(['separate', 'continuous']),
  }).strict(),
  /** The whistle, the riderless horse and the mount jump (U4; phase 2 M4). */
  extraction: z.object({
    /** Arrival delay [min, max] drawn from the horse stream at each whistle; it sets how far behind the last car the horse starts. */
    arrivalDelaySec: z.tuple([z.number().min(0), z.number().min(0)]).refine(([a, b]) => a <= b, { message: 'min must not be above max' }),
    /** How long the horse paces alongside before it drops back. */
    paceWindowSec: positive,
    /** After the pace window, how long before a whistle works again. */
    rewhistleCooldownSec: z.number().min(0),
    /** The lane the horse rides in, tiles out from the car's side. */
    laneOffsetTiles: positive,
    /** How long the horse drops back after the pace window before it leaves the world. */
    dropBackSec: z.number().min(0),
    /** The horse has arrived when it is this close to its lane point beside the player's car. */
    alongsideRangeTiles: positive,
    /** A mount jump needs the horse this close to the door the player stands at. */
    mountRangeTiles: positive,
    /** The player must be this close to a side door on the horse's side to mount (and for the grace window, G18). */
    doorReachTiles: positive,
    /** The mount meter: one back and forth, and perfect and good zone widths (G24: 3% and 15% at 1.85 s; wider meters were tried in PR #81 and Devlin kept this one). */
    meter: z.object({
      /** One full back and forth of the mount meter. */
      sweepPeriodSec: positive,
      /** Perfect and good zone widths as fractions of the meter track. */
      zoneWidths: z.tuple([fraction, fraction]),
    }).strict().refine((m) => m.zoneWidths[0] <= m.zoneWidths[1], { message: 'perfect zone must not be wider than good zone', path: ['zoneWidths'] }),
    /** mountSpill variant group (G15): what a good mount spills. */
    mountSpill: z.enum(['random', 'heaviest', 'share']),
    /** Under \`share\`, the share of carried value a good mount loses. */
    spillShare: fraction,
    /** No progress toward the player's car for this long and the HUD says the horse is blocked. */
    stuckSec: positive,
    /** Farther than this from the player's car (off screen at the run zoom), the riderless horse passes through rocks and water so it cannot get stuck; 0 turns that off. */
    passThroughBeyondTiles: z.number().min(0),
    /** A good mount stuns the horse this long (no steering, speed held), as a failed boarding jump does. */
    goodMountStunSec: z.number().min(0),
    /** The pace window only counts down while the horse is within this of its lane point and keeping up, so a horse held up by rocks or the train keeps its window (issues #60, #82). */
    paceClockRangeTiles: positive,
    /** An alongside horse that falls this far behind its lane point is coming again: it gets a fresh pace window when it is back (issue #82). */
    paceResetTiles: positive,
    /** The called horse's top speed on mud, as a share (the ridden horse uses \`horse.slowZoneSpeedScale\`): 1 keeps it up with the train along a muddy road (issue #82). */
    mudSpeedScale: z.number().gt(0).max(1),
    /** What a stuck horse does on screen (issue #82): \`off\` (default, Devlin's PR #62 playtest) keeps pushing and replanning where it is; \`reroute\` backs off a few tiles first. Either way the HUD asks you to whistle from the other side. */
    unstick: z.enum(['reroute', 'off']),
  }).strict(),
  /**
   * Overrides for the procedural map generator (\`?map=gen\`), merged over base/map-gen.json and checked
   * by MapGenSchema when a map is generated. Absent unless a run sets one, so other runs keep their hash.
   */
  mapGen: z.record(z.unknown()).optional(),
  countdown: z.object({
    /** The run's clock (phase 2). Off, a run never expires. */
    enabled: z.boolean(),
    /** U1: the run and countdown start when the player commits to a train. */
    startsAt: z.enum(['commit', 'boarding']),
    /** Multiplies every train's countdown.baseSec: run length is a plain value (U7, G22); the medium-run preset sets 4. */
    scale: positive,
    /** U3: how long expiry waits while the player is already escaping (horse alongside, near a door on its side). */
    graceSec: z.number().min(0),
    /**
     * trainClock variant group (G6). \`fixed-countdown\`: the train's baseSec x scale clock, draining
     * one second a second. \`next-town\`: on an open line, the clock is the committed train's time to
     * reach the next town, and the run ends as expired in that town.
     * Loops have no towns, so they always use the fixed countdown. Heat never changes either clock (M6b, G34).
     */
    trainClock: z.enum(['fixed-countdown', 'next-town']),
    /** Before G6 (PR #34): \`town\` is trainClock \`next-town\` and \`fixed\` is \`fixed-countdown\`. Kept so older logs replay; it wins over trainClock when set. */
    lineClock: z.enum(['town', 'fixed']).optional(),
    /**
     * The next-town clock near a town (Devlin, PR #69: a 6-car train's tail can still be in the
     * approach flats after its engine is past the town). \`from\`: measure from the \`engine\` or the
     * \`last-car\` (the town stays the target until the last car reaches it). A town closer than
     * \`minSec\` is \`skip\`ped (the clock runs to the town after it) or commit is \`refuse\`d until the
     * train is past it. Absent: engine, 30 s, skip (as G6 shipped, so older logs replay).
     */
    townClock: z.object({
      /** Off: the clock works as G6 shipped (engine, 30 s, skip). The one switch for this stopgap until lawmen board in towns. */
      enabled: z.boolean(),
      /** Measure the time to the town from the \`engine\` or the back of the \`last-car\`. */
      from: z.enum(['engine', 'last-car']),
      /** A town closer than this (from where \`from\` measures) is skipped or refuses commit. */
      minSec: z.number().min(0),
      /** \`skip\`: the clock runs to the town after it. \`refuse\`: commit and Tab switch are refused until the train is past. */
      near: z.enum(['skip', 'refuse']),
    }).strict().optional(),
  }).strict(),
  /**
   * Heat 0 to maxHeat: the record of this robbery (phase 2 M6b). It only rises within a run, never
   * changes the clock, drives the guards by band (\`ai.heatGuards\`) and is the chance of +1 wanted at
   * the run's end (\`wanted.perHeatRoll\`). Every gain goes through raiseHeat with one of these sources.
   */
  /**
   * Town law (thread "Rethink train length versus towns", Devlin 2026-12-11). On an open line, a town
   * has limits from \`limitsBeforeTiles\` before its platform to \`limitsAfterTiles\` past it (the far
   * sign). Trains slow to \`yardSpeedTilesPerSec\` from the near sign until the engine is \`yardTailTiles\`
   * past the far one, so the whole train crosses town slowly. Reaching a town no longer ends the run:
   * lawmen waiting on the platform step onto the cars as they roll past and walk back through the
   * train like guards, then step off at the far sign. A run that is still aboard carries on, and the
   * clock runs to the next town. Off (or absent): towns end the run as G6 shipped.
   */
  townLaw: z.object({
    /** Off: towns end the run as G6 shipped (no yard speed, no lawmen). */
    enabled: z.boolean(),
    /** Where a town's limits begin, tiles before its platform (the near sign): trains slow from here, and committing from here is witnessed. */
    limitsBeforeTiles: z.number().min(0),
    /** Where they end, tiles past the platform (the far sign): lawmen step off here, so the sweep ends inside the town. */
    limitsAfterTiles: z.number().min(0),
    /** How far past the far sign the engine runs at yard speed: about a train's length, so its last car is slow through town too. */
    yardTailTiles: z.number().min(0),
    /** Train speed inside the limits, tiles/s (a train already slower keeps its own). */
    yardSpeedTilesPerSec: positive,
    /** Tiles a train takes to ease down to yard speed before the near sign, and back up after the yard (Devlin, PR #92: no sudden drop). 0: an instant change. */
    easeTiles: z.number().min(0).optional(),
    /** How fast lawmen walk back through the train, tiles/s (Devlin, PR #92: 1.75). Absent: the guards' patrol pace. */
    walkTilesPerSec: positive.optional(),
    /**
     * Seconds out on a platform, the coupling, a ledge or a roof of a car inside a town's limits
     * before the lawmen aboard notice you and come after you (Devlin, PR #92: too easy to dodge them
     * outside). Long enough to cross a coupling. Absent: they only see you as guards do.
     */
    outsideSeenSec: z.number().min(0).optional(),
    /**
     * The quiet window (Devlin, PR #92 round 4): seconds each town stays empty after a train has
     * cleared it (engine \`yardTailTiles\` past the far sign) before the next engine reaches the near
     * sign. The shared timetable spaces trains out to keep it, so it is the same for every player.
     * Absent or 0: only the train gap spaces them.
     */
    quietAfterSec: z.number().min(0).optional(),
    /**
     * Where lawmen step on, one per entry, as a share along the train's guarded cars (0: the first,
     * 0.5: the middle). Each waits on the platform and steps onto that car as it rolls past.
     */
    boardAt: z.array(fraction),
    /** More lawmen per heat band (low / mid / high), the same way: Devlin's extra lawman at car 5 when heat is high. */
    boardAtByHeatBand: z.tuple([z.array(fraction), z.array(fraction), z.array(fraction)]),
    /**
     * Lawmen per heat band (low / mid / high) who step onto the last car with an inside (the
     * caboose) as it passes the platform and walk FORWARD toward the engine, so the sweep closes from
     * both ends (Devlin, PR #92 round 4: an extra lawman walking back from the middle added little).
     * Absent: none.
     */
    fromBackByHeatBand: z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(0)]).optional(),
    /** A lawman's pause at each car's stop as it walks back, seconds. */
    pauseSec: z.number().min(0),
    /** A lawman who catches you ends the run as \`caught\`; false: thrown off like a guard's catch. */
    catchEndsRun: z.boolean(),
    /**
     * Committing while any car of the train is inside a town's limits: the town sees you, and the
     * run's heat starts at \`heatShare\` of maxHeat (Devlin: the low band full). 0 turns it off.
     */
    witness: z.object({
      /** The heat a witnessed run starts with, as a share of maxHeat (0.3334: the low band full). 0: boarding in town is not witnessed. */
      heatShare: fraction,
    }).strict(),
    /** Inside a town's limits the commit prompt waits for E: no timer, no close-range commit. */
    promptOnlyInLimits: z.boolean(),
  }).strict().optional(),
  heat: z.object({
    /** The top of the heat meter; heat gains stop here. */
    maxHeat: positive,
    /**
     * Where the low / mid / high bands meet, as shares of maxHeat (G52): below the first is low,
     * below the second mid, else high. The guards and the HUD's meter both read them.
     */
    bandEdgeShares: z.tuple([fraction, fraction]).refine(([a, b]) => a <= b, { message: 'band edges must not go down' }),
    /** Heat added per event. */
    sources: z.object({
      /** Heat per shot fired (no guns until phase 3). */
      shotFired: z.number().min(0),
      /** Heat when a guard goes alert and raises the alarm. */
      alarmRaised: z.number().min(0),
      /** Heat when a guard first notices the player (goes suspicious). */
      playerSpotted: z.number().min(0),
      /** Heat per guard or player killed (no combat until phase 3). */
      actorKilled: z.number().min(0),
      /** Heat per loot item taken, for an item without its own \`heat\` (items.json). */
      lootTaken: z.number().min(0),
    }).strict(),
    /** Multiplies each item's own \`heat\` (or \`sources.lootTaken\` for an item without one) when it is taken: 1.5 in the heat-harsh preset. */
    lootHeatScale: z.number().min(0),
    /** Heat from which guards resist boarding once combat exists (G30); null or absent is off. A hook only in phase 2. */
    boardingResistanceAt: z.number().min(0).nullable().optional(),
  }).strict(),
  loot: z.object({
    /** Loot density is each train's loot.density x densityScale (U7): 2 fills twice as many slots. */
    densityScale: positive,
    /**
     * Where a train's prizes (strongbox, mail sack) go (core loop PR, Devlin 2026-11-10: good loot is
     * too easy): \`any\` slot that fits, or \`guarded\`, a fitting slot in the car with the most guards
     * (then any car with a guard, then anywhere). \`guarded\` places the guards before the loot.
     */
    prizePlacement: z.enum(['any', 'guarded']),
    /** Searching a prize (an item of category \`prize\`) is slower and louder than other loot. */
    prize: z.object({
      /** A prize's search time is its own time times this (1 = as before; 2.7 makes the strongbox about 6 s). */
      searchTimeScale: positive,
      /** How far searching a prize carries, crouched or not (ai.noise.searchRadiusTiles when that is further). */
      searchNoiseTiles: z.number().min(0),
    }).strict(),
  }).strict(),
  trains: z.record(z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase id with dashes'), z.object({
    /** Shown on the HUD and the off-screen arrows. */
    name: z.string(),
    /** Route id in the map the train runs on. */
    route: z.string(),
    /** The train's steady speed along its route. */
    speedTilesPerSec: positive,
    /** Template of the engine at the front. */
    engine: z.string(),
    /** The car type between engine and caboose; run generation picks a layout of that type for each car. */
    carType: z.string(),
    /** How many cars of \`carType\` (a plain value: the long-train preset sets 6). */
    carCount: z.number().int().min(0),
    /** Only pick from these layouts of \`carType\` (the doors-both-sides preset); all layouts of the type when absent. */
    layouts: z.array(z.string()).min(1).optional(),
    /** Template of the last car, if any. */
    caboose: z.string().optional(),
    /** The share of newly spawned trains with a caboose; fixed for each train. Always when absent. */
    cabooseShare: fraction.optional(),
    /**
     * Cabooses are common early on and rarer as the outlaw grows (Devlin, PR #74 playtest): with no
     * loot earned yet the share is \`share\`, falling in a straight line to \`cabooseShare\` at \`untilEarned\`
     * dollars earned this life (lifetime earned since \`lifeEarnedAtStart\`: the host sets it from the
     * life record and the sim resets it when a life ends; Devlin 2026-12-16).
     */
    cabooseEarly: z.object({
      /** The caboose share with nothing earned yet. */
      share: fraction,
      /** Dollars earned by which the share has fallen to \`cabooseShare\`. */
      untilEarned: positive,
    }).strict().optional(),
    /**
     * After picking layouts, make sure the train can be boarded: \`both\` swaps in layouts until each
     * side has at least one side door, \`one\` until any side has one, \`off\` leaves the picks alone.
     */
    requireSideDoors: z.enum(['both', 'one', 'off']),
    /** At most this many cars get side doors: extra door cars swap to doorless layouts (long trains). */
    maxSideDoorCars: z.number().int().min(0).optional(),
    countdown: z.object({
      /** The run's clock on this train before countdown.scale and heat (open lines use the time to the next town instead). */
      baseSec: positive,
    }).strict(),
    loot: z.object({
      /** Loot table (from loot-tables.json) the train's loot is drawn from. */
      table: z.string(),
      /** The share of each car's eligible loot slots filled (times loot.densityScale, at most all of them). */
      density: fraction,
    }).strict().optional(),
    /** Guards placed on the layouts' guard spawns at commit (at most one per spawn). At wanted level 0: \`base\` plus \`perCar\` for each car with guard spawns, rounded. */
    guards: z.object({
      /** Guards on every train of this type, however long. */
      base: z.number().int().min(0).optional(),
      /** Extra guards per car with guard spawns, rounded (Devlin 2026-10-17: about 2 per 3 cars to start). */
      perCar: z.number().min(0).optional(),
      /** Extra guards on this train per wanted level, rounded, on top of \`wanted.guardBonus\` (phase 2 M5). */
      perWantedLevel: z.number().min(0).optional(),
      /**
       * The chance one of the train's guards stands in the caboose instead (Devlin PR #65: "guards in the
       * caboose sometimes"). Caboose guard spawns are only used this way, and the caboose never adds to \`perCar\`.
       */
      cabooseChance: fraction.optional(),
      /** This train type's own mix of guards walking between cars, over \`ai.rounds\` (any of the three). */
      rounds: z.object({
        /** Share of patrolling guards that walk rounds to the next cars. */
        share: z.number().min(0).max(1),
        /** How many cars either side their rounds go. */
        reachCars: z.number().int().min(0),
        /** Chance this train has one walker, a guard who walks every guarded car end to end. */
        walkerChance: z.number().min(0).max(1),
      }).partial().strict().optional(),
    }).strict().optional(),
    /** Train verbs the train uses (M2: search). */
    verbs: z.array(z.enum(['search'])),
  }).strict()).refine((t) => Object.keys(t).length > 0, { message: 'at least one train' }),
  /**
   * Which trains run on the map (trainMix variant group). \`map\` uses the map's own trains, or one
   * \`mailTrain\` when the map lists none; the other modes take the map's train slots (or
   * \`trainCount\` slots spread along the mail train's route) and make about \`blankShare\` of them
   * \`blankTrain\`, keeping at least one mail train.
   */
  trainMix: z.object({
    /** \`map\`: the map's own trains; \`all-mail\`, \`mixed\`, \`mostly-blank\`: every slot a mail train, about half blank, or most blank. */
    mode: z.enum(['map', 'all-mail', 'mixed', 'mostly-blank']),
    /** Train id (from \`trains\`) that carries loot. */
    mailTrain: z.string(),
    /** Train id with nothing worth taking. */
    blankTrain: z.string(),
    /** How many train slots when the map lists none. */
    trainCount: z.number().int().positive(),
    /** About this share of the slots become blank trains (at least one mail train stays). */
    blankShare: fraction,
  }).strict(),
  /** Carrying (lootCarry variant group switches the two flags): a hard limit and a weight slowdown. */
  carry: z.object({
    /** Refuse pickups over maxWeight or maxItems. */
    limitEnabled: z.boolean(),
    /** Walk slower as carried weight goes up from slowdownFromWeight. */
    slowdownEnabled: z.boolean(),
    /** Weight units; a pickup that would go over is refused while the limit is on. */
    maxWeight: positive,
    /** Items; a pickup that would go over is refused while the limit is on. */
    maxItems: z.number().int().positive(),
    /** Walking slows from this weight, linearly down to minSpeedScale at maxWeight. */
    slowdownFromWeight: z.number().min(0),
    /** Walk speed at maxWeight, as a share of normal. */
    minSpeedScale: z.number().gt(0).max(1),
    /** Carrying any prize (category \`prize\`) also scales walking by this, on top of the weight slowdown (1 = off). */
    prizeSpeedScale: z.number().gt(0).max(1),
  }).strict().refine((c) => c.slowdownFromWeight <= c.maxWeight, { message: 'slowdown must start at or below the max', path: ['slowdownFromWeight'] }),
  verbs: z.object({
    /** Hold E on a loot slot for searchTimeSec (or the item's own searchTimeSec) x timeScale to take what is there. */
    search: z.object({
      /** How long a search takes when the item does not set its own time. */
      searchTimeSec: positive,
      /** Holding E on a hidden stash this long (x timeScale) reveals its item, which is then searched like visible loot. */
      hiddenSearchTimeSec: positive,
      /** Scales every search time (the slow-search preset sets 2.5). */
      timeScale: positive,
      /** Walk speed while searching, as a share of normal. */
      walkSpeedScale: fraction,
      /** Moving this far from the slot cancels the search and loses its progress. */
      cancelRangeTiles: positive,
      /** How close to a slot pressing E starts searching it. */
      reachTiles: positive,
      /** Fill loot slots tagged hidden (on by default since the M2 playtest, so a stash can be missed). */
      hiddenLoot: z.boolean(),
    }).strict(),
    /**
     * Click aboard: throw a rock at the mouse (core loop PR). It lands up to rangeTiles away,
     * stopped by walls (and furniture unless overFurniture), and every guard not already alert within noiseRadiusTiles of where it lands
     * turns suspicious and goes to look there for at least checkSec.
     */
    throw: z.object({
      /** Rocks per run (0 turns throwing off). */
      perRun: z.number().int().min(0),
      /** How far a rock flies before it drops. */
      rangeTiles: positive,
      /** Guards this close to where it lands hear it. */
      noiseRadiusTiles: z.number().min(0),
      /** A guard that heard it searches there at least this long before it can calm down. */
      checkSec: z.number().min(0),
      /** The rock flies over crates and barrels (Devlin, PR #68 playtest); only walls, windows and shut doors stop it. Off, anything you can't walk through stops it. */
      overFurniture: z.boolean(),
    }).strict(),
  }).strict(),
  /**
   * The combat test (a spike pulled forward from Phase 3, preset combat-test): the player's revolver
   * aboard, and mail train guards who shoot back once \`combat.guards\` says they may. Off in base, so
   * the default game is unchanged.
   */
  // dev-only: merge (combat test switch; combat becomes a mechanic or is dropped after the test)
  combat: z.object({
    /** The whole feature: the revolver aboard and guards who shoot back. Off, a click throws a rock as before. */
    enabled: z.boolean(),
    /** The player's revolver: picked on the item wheel (T aboard), a click fires at the mouse, Y reloads early. */
    player: z.object({
      /** What is in hand at the start of a robbery: the rocks (a click throws, as with combat off), empty hands or the revolver. */
      startHand: z.enum(['rock', 'hands', 'revolver']),
      /** Rounds in the cylinder. */
      rounds: z.number().int().positive(),
      /** Spare rounds carried into each robbery for reloads; null is unlimited (Devlin, PR #109: limited ammo). */
      spareRounds: z.number().int().min(0).nullable(),
      /** How long drawing the revolver takes (picking it on the wheel) before it can fire; putting it away is instant. */
      drawSec: z.number().min(0),
      /** The least time between two shots. */
      shotGapSec: z.number().min(0),
      /** How long a reload takes; it starts on its own when the cylinder is empty. */
      reloadSec: z.number().min(0),
      /** How far off the aim a shot can go, as a whole cone width in degrees, walking or standing. */
      spreadDeg: z.number().min(0).max(90),
      /** The same while running (Shift). */
      runSpreadDeg: z.number().min(0).max(90),
    }).strict(),
    /** Every shot, the player's and the guards'. */
    shot: z.object({
      /** How fast a shot flies. */
      speedTilesPerSec: positive,
      /** How far a shot flies before it drops. */
      rangeTiles: positive,
      /** Every guard within this many tiles of the shooter hears a player's shot and goes alert. */
      hearTiles: z.number().min(0),
      /** What a player's shot does to the guards on the train beyond \`hearTiles\` (Devlin, PR #109). */
      restOfTrain: z.object({
        /** They remember you, as an alerted guard does: the red eye, and \`ai.guardMemory\`'s wider sight and hearing. Needs \`ai.guardMemory.enabled\`. */
        remember: z.boolean(),
        /** Whether they also come: \`none\` (stay at their posts), \`suspicious\` (the ear shows and they search where it was fired) or \`alert\` (as if close by). */
        respond: z.enum(['none', 'suspicious', 'alert']),
      }).strict(),
      /** How close a shot passes to someone to hit them. */
      hitRadiusTiles: positive,
    }).strict(),
    /** Guards: when they draw, how they shoot, and what a hit on them does. */
    guards: z.object({
      /** A guard who sees you with the revolver in hand goes alert at once (no suspicious step). */
      alertOnDrawnGun: z.boolean(),
      /** Hits that knock a guard out for the rest of the robbery. */
      hitPoints: z.number().int().positive(),
      /** Guards draw once heat reaches this band (0 low, 1 mid, 2 high); null: never because of heat. */
      atHeatBand: z.number().int().min(0).max(2).nullable(),
      /** Guards draw once the player has fired this robbery. */
      afterPlayerFires: z.boolean(),
      /** An alert guard that may shoot fires at a player it sees within this range. */
      rangeTiles: positive,
      /** How long a guard stands and aims, its red aim line showing, before it fires: the warning to duck. */
      aimSec: z.number().min(0),
      /** After a shot, how long a guard goes on chasing before it can aim again. */
      cooldownSec: z.number().min(0),
      /** Day health a guard's hit takes off (health.max is 100). Hits are spaced by collision.cooldownSec. */
      damage: z.number().min(0),
      /** How far off a guard's shot can go, as a whole cone width in degrees. */
      spreadDeg: z.number().min(0).max(90),
    }).strict(),
  }).strict(),
  /** HUD options that presets may set. */
  hud: z.object({
    /** Show train names on the off-screen arrows. */
    showTrainNames: z.boolean(),
    /** On an open line, show when the next train is due at the next town under the clock (G6; off since Devlin's PR #47 playtest: not useful yet). */
    showTownEta: z.boolean(),
    /** How long the loot total shows in the top right after you get off the train with loot (Devlin, PR #36). */
    lootTotalSec: z.number().min(0),
    /** Seconds the end-of-run summary waits after the run ends, so the landing, LOST LOOT and banked notices can be read first (issue #79); 0 shows it at once. */
    summaryDelaySec: z.number().min(0),
    /** How long the LOST LOOT text stays over the rider after a good mount spill or a throw off (issue #79; was 2 s). */
    lostLootSec: z.number().min(0),
    /**
     * Seeing past your car (Devlin, PR #68 playtest: guards in the next car saw you before you could
     * see them). Inside a car (or on an end platform or the coupling) within rangeTiles of an end with a clear line through the end doors,
     * the near part of the next car is drawn open (no loot) out to rangeTiles from you, with the guards
     * in it and their cones; guards' cones alone show from coneMarginTiles past their reach. With matchGuardSight, a guard in another car shows (through the
     * doorways, nothing in between) as far away as it could see you: its sight range with the heat
     * band and memory bonuses, never less than ai.sight.rangeTiles.
     */
    peekNextCar: z.object({
      /** Near an end door, the near part of the next car opens up and its guards show. */
      enabled: z.boolean(),
      /** How far from you the peek reaches into the next car (about a rock throw). */
      rangeTiles: z.number().min(0),
      /** A guard's cone shows through walls and roof while it is within its sight range plus this many tiles of you, so you see it coming (0 never). */
      coneMarginTiles: z.number().min(0),
      /** A guard in another car shows as far away as it could see you (its heat and memory sight bonuses included). */
      matchGuardSight: z.boolean(),
    }).strict(),
    /**
     * Stretches of an open line (G10a): entering one shows its name as a banner for
     * \`stretchBannerSec\` (0 never). \`stretchZoom\` sets how the camera reads the land's sightlines:
     * \`off\` keeps one zoom range everywhere; \`cap\` limits how far you can zoom out to the stretch
     * profile's \`stretchZoomOut\` (open flats wide, timber close), easing in over
     * \`stretchZoomEaseSec\` as it tightens; \`auto\` also moves the zoom itself to that value off the
     * train. Client only.
     */
    stretchBannerSec: z.number().min(0),
    /** Draw a sign with the stretch's name where each stretch begins (Devlin, PR #69: a setting to remove them). */
    stretchSigns: z.boolean(),
    /** off, cap or auto: how a stretch limits the zoom (see above). */
    stretchZoom: z.enum(['off', 'cap', 'auto']),
    /** The furthest zoom out (smaller is wider) per stretch profile id; a profile not listed has no limit. */
    stretchZoomOut: z.object({
      /** Open flats: long sightlines, so you can zoom out furthest. */
      flats: zoomOut,
      /** Broken country. */
      broken: zoomOut,
      /** Timber: trees close round you, so the view stays close. */
      timber: zoomOut,
      /** River valleys. */
      river: zoomOut,
      /** Mesa country. */
      mesa: zoomOut,
    }).partial().catchall(zoomOut),
    /** Seconds the view takes to ease in when a stretch's zoom limit tightens. */
    stretchZoomEaseSec: z.number().min(0),
  }).strict(),
  /** Camera options (client only). */
  camera: z.object({
    /** Farthest zoom only when standing still (Devlin, PR #83; on by default after his playtest): once the horse moves faster than \`stillTilesPerSec\`, the view eases in to \`ridingMinZoom\` and the zoom keys stop there; it stays there when you stop, and you zoom back out by hand to scout. */
    scoutZoomOnlyStill: z.boolean(),
    /** The farthest zoom while riding, with scoutZoomOnlyStill on. */
    ridingMinZoom: positive,
    /** Below this horse speed, in tiles per second, counts as standing still for scoutZoomOnlyStill. */
    stillTilesPerSec: z.number().min(0),
  }).strict(),
  /**
   * Placeholder sound levels (client only; U still mutes). Volumes scale each sound's normal level
   * (1 = as before, 0 = silent); \`tickVolume\` multiplies \`volume\` for the countdown ticks. The
   * countdown ticks every \`tickEverySec\` countdown seconds, then every \`finalTickEverySec\` in the
   * last \`finalCountdownSec\` (Devlin, 2026-10-19). Any of the three at 0 turns that part off.
   */
  audio: z.object({
    /** Master volume for every sound (1 = normal, 0 = silent). */
    volume: z.number().min(0),
    /** Countdown tick loudness, times \`volume\`. */
    tickVolume: z.number().min(0),
    /** The countdown ticks every this many countdown seconds (0: no regular ticks). */
    tickEverySec: z.number().min(0),
    /** The last this many countdown seconds tick faster (0: no final ticks). */
    finalCountdownSec: z.number().min(0),
    /** Tick spacing in the final countdown. */
    finalTickEverySec: z.number().min(0),
  }).strict(),
  /**
   * Warning that a train is about to come into view (client only; U still mutes): a low rumble
   * that grows as an off-screen train closes on the edge of the view, one distant whistle when it
   * is close, and a soft glow on the screen edge where it will come in (Devlin, 2026-12-11).
   */
  trainApproach: z.object({
    /** Play the rumble and whistle (false: no sound, the glow alone if it is on). */
    sound: z.boolean(),
    /** Rumble and whistle loudness at the edge of the view, times \`audio.volume\` (1 = normal). */
    volume: z.number().min(0),
    /** The rumble's own loudness, times \`volume\` (0: no rumble, whistle only). */
    rumbleVolume: z.number().min(0),
    /** The whistle's own loudness, times \`volume\` (0: silent, like \`whistle\` false). */
    whistleVolume: z.number().min(0),
    /** A train closing on the view starts to rumble this many tiles beyond the screen edge. */
    triggerTiles: positive,
    /** Sound the distant whistle on the way in (at each of \`whistleTiles\`). */
    whistle: z.boolean(),
    /** The whistle sounds once as the train passes each of these distances beyond the screen edge, in tiles (Devlin, PR #91 playtest, issue #93: at 60 and 15). Independent of \`triggerTiles\`, e.g. [250,18] whistles long before the rumble. */
    whistleTiles: z.array(z.number().min(0)),
    /** The glow on the screen edge where a train will come in (Devlin, PR #91). */
    edgeGlow: z.object({
      /** Show the glow (off by default after Devlin's first PR #91 playtest). */
      enabled: z.boolean(),
      /** The glow starts this many tiles beyond the screen edge and grows as the train nears. */
      startTiles: positive,
      /** The glow's look where it starts (\`startTiles\` out); it blends into \`near\` as the train closes in (Devlin, PR #91). */
      far: z.object({
        /** Glow size where it starts (1 = about 200 px along the edge, 40 px deep). */
        scale: z.number().min(0),
        /** Glow opacity where it starts (1 = normal; 2 to 3 is near solid). */
        opacity: z.number().min(0),
        /** Pulses per second where it starts (0: steady). */
        pulseHz: z.number().min(0),
      }).strict(),
      /** The glow's look with the train at the screen edge. */
      near: z.object({
        /** Glow size at the screen edge (1 = about 200 px along the edge, 40 px deep). */
        scale: z.number().min(0),
        /** Glow opacity at the screen edge (1 = normal; 2 to 3 is near solid). */
        opacity: z.number().min(0),
        /** Pulses per second at the screen edge (0: steady). */
        pulseHz: z.number().min(0),
      }).strict(),
    }).strict(),
    /** Seconds the rumble takes to ease down to \`onScreenVolume\` after the train comes on screen (0: at once). */
    holdSec: z.number().min(0),
    /** A train on screen keeps rumbling at this share of \`volume\` (Devlin, PR #91: 15%; 0: silent once it is in view). */
    onScreenVolume: z.number().min(0),
  }).strict(),
  /** Catalogs merged in from cell-types.json, items.json, loot-tables.json and car-templates.json. */
  cellTypes: z.array(CellTypeSchema).min(1),
  items: z.record(ItemSchema),
  lootTables: z.record(LootTableSchema),
  carTemplates: z.record(CarTemplateSchema),
  /**
   * Wanted level (phase 2 M5, U11): 0 to \`maxLevel\`, read only when a run is generated. Each level
   * adds \`guardBonus[level]\` guards to every train (the last entry covers higher levels), plus the
   * train's \`guards.perWantedLevel\` x level. \`forceLevel\` (preset or \`?wanted=\`) sets the level a run
   * uses; such runs are practice and save nothing (G8, G9). Null or absent: the saved level.
   */
  wanted: z.object({
    /** The highest wanted level. */
    maxLevel: z.number().int().min(0),
    /** Extra guards on every train at each wanted level, from level 0 (a list: set it in a preset). */
    guardBonus: z.array(z.number().int().min(0)).min(1),
    /** Play every run at this wanted level as practice, saving nothing; null: the saved level. */
    forceLevel: z.number().int().min(0).nullable().optional(),
    /** Wanted levels each guard throw-off adds at the end of the run, whatever the outcome (Devlin, PR #46 playtest). */
    perThrowOff: z.number().int().min(0),
    /** Each wanted level the run was robbed at raises its loot by this share: 0.25 is x1.5 at two stars (stakes PR). */
    lootBonusPerLevel: z.number().min(0),
    /** Wanted levels a heat roll that hits adds: at a run's end, heat as a share of maxHeat is the chance (G35, outcomePolicy.<outcome>.heatRoll). */
    perHeatRoll: z.number().int().min(0),
    /**
     * Off (Devlin, PR #58 playtest): a run that already gains wanted (caught, thrown off, expired)
     * doesn't roll heat on top, so that wanted is the only wanted it gains. On: the roll adds to it.
     */
    heatRollStacks: z.boolean(),
    /**
     * How wanted comes down at each new day (G36, G46; experiment 6): \`none\`, \`per-day\` (by
     * \`decayPerDay\` every day) or \`per-quiet-day\` (only after a day where no run added wanted).
     */
    decay: z.enum(['none', 'per-day', 'per-quiet-day']),
    /** Wanted levels taken off at each new day the decay rule applies to. */
    decayPerDay: z.number().int().min(0),
    /**
     * With \`forceLevel\` set: the forced level is only where the session starts, and outcomes, heat
     * rolls and decay move it for the rest of the session, still saving nothing (experiment 6).
     * Off: every run uses \`forceLevel\` as it is.
     */
    practiceMoves: z.boolean(),
  }).strict().refine((w) => w.forceLevel == null || w.forceLevel <= w.maxLevel, { message: 'forceLevel must not be above maxLevel', path: ['forceLevel'] }),
  outcomePolicy: z.object({
    /** Dying (health 0). */
    died: z.object({
      /** Bank the loot carried when you die. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) by dying. */
      wantedDelta: z.number().int(),
      /** The share of the bank a death takes. */
      bankLossFraction: fraction,
      /** Roll heat for +\`wanted.perHeatRoll\` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
      /** Persistent fields a death wipes (roguelike presets). */
      reset: z.array(z.enum(['wantedLevel', 'bank', 'lifetimeEarned', 'upgrades'])),
    }).strict(),
    /** Esc on the horse before boarding. */
    cancelled: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +\`wanted.perHeatRoll\` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** The countdown ran out with you still aboard. */
    expired: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +\`wanted.perHeatRoll\` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** Got off on the horse the whistle brought. */
    extracted: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +\`wanted.perHeatRoll\` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** F on the horse mid-run (Devlin, 2026-10-19). */
    cashedOut: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +\`wanted.perHeatRoll\` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** A guard threw you off and the doors shut behind you (Devlin, PR #46 playtest): the run ends there. The throw's own wanted level is \`wanted.perThrowOff\`. */
    caught: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +\`wanted.perHeatRoll\` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
  }).strict(),
  /**
   * F on the horse during a run (after a guard throws you off) ends the run and banks what you
   * carry (Devlin, 2026-10-19). Doors: with \`closeDoors\` a cash-out shuts that train's doors, and
   * with \`closeDoorsOnThrownOff\` being thrown off by a guard does (Devlin, 2026-10-20), so you
   * cannot board it again: cash out or Tab to another train. A shut train cannot be boarded,
   * committed or switched to for \`doorsReopenSec\` (0: for the rest of the session).
   */
  /**
   * Making camp (stakes PR, Devlin 2026-11-12). With \`atCamp\`, a run that would bank its loot
   * (extracted, cashed out, caught) puts it in your saddlebag instead. Hold C on a stopped horse with
   * no run on for \`campHoldSec\` to make camp where you are: it ends the day and (with \`campStash\`)
   * moves the saddlebag into the stash for a supplies fee, or else banks it. At a town the same hold
   * takes the stage home (\`stageHome\`), which banks the saddlebag and the stash.
   * You must be \`campDistanceTiles\` plus \`campDistancePerWantedTiles\` per wanted level off the line
   * (times \`coverDistanceScale\` in cover), and the train you robbed must not see you. Until you camp,
   * dying loses the saddlebag and each hard crash spills \`crashSpillShare\` of it. Off: loot banks at the run's end.
   */
  bank: z.object({
    /** Loot banks only when you make camp; off, it banks the moment the run ends. */
    atCamp: z.boolean(),
    /** How long C is held on a stopped horse to make camp. */
    campHoldSec: z.number().min(0),
    /** The horse counts as stopped for camping at this speed or slower. */
    campStopSpeedTilesPerSec: z.number().min(0),
    /** Riding this far from where you made camp breaks camp. */
    campLeaveTiles: positive,
    /** How far off the line (any track) you must be to make camp at wanted level 0. */
    campDistanceTiles: z.number().min(0),
    /** Extra distance off the line per wanted level (a bounty will replace this later). */
    campDistancePerWantedTiles: z.number().min(0),
    /** In cover the distance needed is scaled by this. */
    coverDistanceScale: fraction,
    /** Cover: blocked tiles (timber, rocks, canyon walls, mesas) counted within this radius... */
    coverRadiusTiles: z.number().int().min(1),
    /** ...at least this many of them. */
    coverMinTiles: z.number().int().min(1),
    /** Camp needs firm ground: no water, deep water or mud within this radius (0 checks only the tile you stand on). */
    campGroundRadiusTiles: z.number().int().min(0),
    /** The train you robbed sees you within this distance (not in cover), and you cannot make camp. */
    trainSightTiles: z.number().min(0),
    /** Share of the saddlebag's value (and items, rounded up) each hard riding crash spills. */
    crashSpillShare: fraction,
    /** Only a crash this hard or harder (speed lost, tiles/s) spills the saddlebag; softer knocks keep it. */
    crashSpillMinImpactTilesPerSec: z.number().min(0),
    /**
     * Making camp moves the saddlebag into the stash instead of banking it (Devlin, 2026-12-13,
     * camping doc rule 1): the stash is safe from crashes and throw-offs but lost if you die, and
     * banks only when you take the stage home from a town. Off: making camp banks, as before. On a
     * map with no towns there is no stage, so making camp banks the stash too.
     */
    campStash: z.boolean(),
    /** Supplies for a night at camp, paid out of the stash (all of it, if the stash is short). */
    campFee: z.number().min(0),
    /** Extra supplies fee per wanted level (a bounty will replace this later). */
    campFeePerWanted: z.number().min(0),
    /** The supplies fee is at most this share of the saddlebag you camp with (Devlin, #72 playtest: up to 25%). An empty saddlebag camps free. 1: no cap below the whole bag. */
    campFeeMaxShare: z.number().min(0).max(1),
    /** Making camp refills health (the old rule). Off (camping doc rule 2): health carries into the next day. */
    campHeals: z.boolean(),
    /**
     * Hold C on a stopped horse at a town to take the stage home (camping doc rule 3; a stand-in
     * until towns get a station building): banks the saddlebag and the stash, refills health and
     * ends the day there.
     */
    stageHome: z.boolean(),
    /** A rider this close to a town (its spot on the line) can take the stage home. */
    stageTownTiles: positive,
  }).strict(),
  cashOut: z.object({
    /** F on the horse during a run cashes out. */
    enabled: z.boolean(),
    /** Cashing out shuts that train's doors. */
    closeDoors: z.boolean(),
    /** Being thrown off by a guard shuts that train's doors. */
    closeDoorsOnThrownOff: z.boolean(),
    /** A guard throw that shuts the doors ends the run \`caught\` (Devlin, PR #46 playtest). Off for later, when outside ladders give a way back on. */
    shutDoorsEndRun: z.boolean(),
    /** Shut doors open again after this long (0: never, for the rest of the session). */
    doorsReopenSec: z.number().min(0),
  }).strict(),
  horse: z.object({
    /** Tiles per second. */
    maxSpeed: positive,
    /** Tiles per second squared, as are the rates below. */
    accel: positive,
    /** Slowdown while holding S. */
    brake: positive,
    /** Slowdown with the throttle released, under the coast throttle model. */
    dragTilesPerSec2: positive,
    /** How fast W and S move the target speed under the cruise throttle model. */
    cruiseTargetRateTilesPerSec2: positive,
    /** Top speed on slow ground, as a fraction of maxSpeed. */
    slowZoneSpeedScale: z.number().gt(0).max(1),
    /** Top speed wading through water, as a fraction of maxSpeed; entering water drops to it at once. */
    waterSpeedScale: z.number().gt(0).max(1),
    /** How fast the horse turns toward the steered heading. */
    turnRateDegPerSec: positive,
    /** steering variant group: direction keys set a screen heading, or A/D turn the horse. */
    steering: z.enum(['screen', 'heading']),
    /** throttleModel variant group: what releasing W does. */
    throttleModel: z.enum(['hold', 'coast', 'cruise']),
    /** After boarding, the riderless horse runs off for this long and then leaves the world (U4). */
    runOffSec: z.number().min(0),
    /** handlingModel variant group (\`arcade-boost\` on, \`arcade\` off): Shift gives a short burst above top speed, then a cooldown (G20). */
    boost: z.object({
      /** Shift boosts the horse. */
      enabled: z.boolean(),
      /** How long the burst lasts. */
      durationSec: positive,
      /** Top speed during the burst, as a multiple of maxSpeed (1.4 is +40%). */
      topSpeedScale: z.number().min(1),
      /** Wait after a burst ends before the next. */
      cooldownSec: z.number().min(0),
      /** Extra acceleration toward the raised top speed during the burst, on top of the throttle. */
      accelTilesPerSec2: positive,
    }).strict(),
    /**
     * The ridden horse shies from rocks, trees and walls ahead (Devlin, 2026-12-14): it reins in hard
     * and veers toward the clearer side, so running into them is rare and soft. Trains are not avoided.
     */
    shy: z.object({
      /** The horse shies at all. */
      enabled: z.boolean(),
      /** It also turns toward the clearer side, not just slows. */
      steer: z.boolean(),
      /** While steering away it turns this many ticks' worth of its normal turn rate each tick (on top of the rider's own steering). */
      turnTicks: z.number().int().min(0),
      /** It looks this far ahead, in seconds of travel at its speed. */
      lookaheadSec: z.number().min(0),
      /** ...and at least this many tiles. */
      minLookTiles: z.number().min(0),
      /** It reins in to this speed; slower than this it does not shy, so you can walk right up to a rock. */
      safeSpeedTilesPerSec: z.number().min(0),
      /** How hard it reins in. */
      brakeTilesPerSec2: positive,
    }).strict(),
  }).strict(),
  /**
   * Outside the cars (sneaking PR 2): end platforms, the coupling between them and side ledges.
   * Sizes may be fractions of a tile: the grid gives each a whole number of cells and cuts the
   * outermost short, so the train's spacing in the world is exact.
   */
  outside: z.object({
    /** Side ledges are walkable (off: they are still drawn, but blocked). */
    ledges: z.boolean(),
    /** Depth of the platform at each end of every car; with the coupling gap this spaces the cars apart. */
    platformDepthTiles: z.number().min(0).max(8),
    /** Open gap between two cars' platforms, crossed on the coupling plate. */
    couplingGapTiles: z.number().min(0).max(8),
    /** Width of the coupling plate across the gap, centred on the car (end doors are rows 2-4 of 7). */
    gangwayWidthTiles: z.number().int().min(0),
    /** Width of the ledge outside each long wall (any width over 0: on a ledge you press flat against the wall). */
    ledgeWidthTiles: z.number().min(0).max(4),
    /** Open doorways (end and side doors) do not block sight, so a guard sees out onto a platform or the ledge by a door, and through the end doors along the train. */
    seeThroughDoorways: z.boolean(),
    /** Top speed on a platform or the coupling plate (inside: 4 walking, 8 running). */
    platformSpeedTilesPerSec: positive,
    /** Top speed shimmying along a ledge. */
    ledgeSpeedTilesPerSec: positive,
    /** How far footsteps carry on a platform and on a ledge, as a multiple (floor is 1). */
    platformNoise: z.number().min(0),
    /** Moving on a ledge, at any pace: how far it carries, through the wall (Devlin, 2026-10-21: a guard just the other side hears you). */
    ledgeNoiseRadiusTiles: z.number().min(0),
    /** Trackside rocks: blocked ground this far outward of a player on a ledge scrapes them (collision scrape damage); under them, knocks them off when \`knockOff\` is on, shutting the train's doors only with \`closeDoors\`. */
    scrape: z.object({
      /** How far outward of a player on a ledge the rocks reach to scrape them. */
      glanceTiles: z.number().min(0),
      /** A rock right under a player on a ledge knocks them off the train. */
      knockOff: z.boolean(),
      /** Being knocked off by a rock shuts the train's doors. */
      closeDoors: z.boolean(),
    }).strict(),
    /** Walking on the roofs (sneaking PR 3). */
    roof: z.object({
      /** Ladders and roofs are there to use (off: no ladders, so no one gets up). */
      enabled: z.boolean(),
      /** Which end platforms of a car with ladders have one. */
      ladderEnds: z.enum(['both', 'front', 'rear']),
      /** The share of a train's cars that have ladders (at least one car); which ones is fixed by the train's car list (Devlin, PR #36: 2 of 3). */
      ladderCarShare: z.number().gt(0).max(1),
      /** The row across the car the ladder stands at (0 is the left side; end doors are rows 2-4 of 7). */
      ladderRow: z.number().int().min(0),
      /** E climbs within this distance of a ladder's foot (on the platform) or its top (on the roof). */
      ladderReachTiles: positive,
      /** How long a climb up or down takes, for the player and for guards. */
      climbSec: z.number().min(0),
      /**
       * \`perTrain\` ladders up the long sides of the cars that have end ladders. The train id and car
       * list pick the car, side, end and (when ranged) distance from that end. Reached by jumping
       * from the horse (\`boarding.targets.sideLadders\`) or with E from the ledge beside it; it climbs
       * to the roof in \`climbSec\` (issue #60, PR #65).
       */
      sideLadder: z.object({
        /** The car end the side ladder is measured from (\`either\` picks one for each train). */
        end: z.enum(['front', 'rear', 'either']),
        /** How far in from that end it stands, or [min, max] tiles for a deterministic per-train pick. */
        fromEndTiles: z.union([
          z.number().min(0.5),
          z.tuple([z.number().min(0.5), z.number().min(0.5)]).refine(([min, max]) => min <= max, { message: 'minimum must not be above maximum' }),
        ]),
        /** How many side ladders a train has. */
        perTrain: z.number().int().min(0),
      }).strict(),
      /** Climbing, more than this share of the way up a ladder you are out of reach of a guard at its foot (Devlin, PR #65). */
      climbSafeShare: z.number().min(0).max(1),
      /** Top speed on a roof, running; walking is half, crouched is this times player.crouch.speedScale (inside: 8 running). */
      speedTilesPerSec: positive,
      /** Footsteps on a roof carry this far to a guard in the car below or on a roof: walking, running, crouched; and the thud of a jump's landing for landSec. */
      noise: z.object({
        /** How far walking on a roof carries. */
        walkRadiusTiles: z.number().min(0),
        /** How far running on a roof carries. */
        runRadiusTiles: z.number().min(0),
        /** How far crouching on a roof carries. */
        crouchRadiusTiles: z.number().min(0),
        /** How far the thud of a jump's landing carries. */
        landRadiusTiles: z.number().min(0),
        /** How long the landing thud lasts. */
        landSec: z.number().min(0),
      }).strict(),
      /** A guard out on a platform, the coupling or a ledge sees you on a roof within this far of the edge over them (inside, never). */
      edgeSeenTiles: z.number().min(0),
      /** The same, crouched. */
      crouchEdgeSeenTiles: z.number().min(0),
      /** How far a guard up on a roof sees along the roofs (Devlin, PR #36: the whole car). */
      guardSightTiles: positive,
      /** Guards who heard or saw you up there climb up after you (off: they stand below and look up). */
      guardsClimb: z.boolean(),
      /**
       * Guards on a roof run and jump the gap to follow you to the next car's roof, landing short on the
       * platform this share of the time; they also climb a neighbour's ladder to reach a roof without one,
       * and drop off a roof end when their car has no ladder down (Devlin, PR #36 playtest, 2026-10-28).
       */
      guardJump: z.object({
        /** Guards jump the gaps between roofs. */
        enabled: z.boolean(),
        /** The share of guard jumps that land short on the platform. */
        shortShare: z.number().min(0).max(1),
      }).strict(),
      /** A drop off a roof onto the platform or coupling (a short jump, or walking off the end) staggers you this long; it is loud, like the landing stumble. */
      dropStumbleSec: z.number().min(0),
      /** Space on a roof: you fly airSec at your speed, plus pushTiles; a running jump clears a gap only from near the edge. */
      jump: z.object({
        /** How long a jump keeps you in the air, moving at your speed. */
        airSec: positive,
        /** Extra distance every jump adds on top of your speed x airSec. */
        pushTiles: z.number().min(0),
        /** How high the player is drawn at the top of a jump (view only). */
        liftTiles: z.number().min(0),
      }).strict(),
      /** Falling off a roof (a bad jump or a slip) brings the guards in the car you fell from and \`cars\` cars either side to check, for at least checkSec. */
      fallAlert: z.object({
        /** Falling off a roof sends guards to check. */
        enabled: z.boolean(),
        /** Guards this many cars either side of the fall come too. */
        cars: z.number().int().min(0),
        /** Guards search where you fell for at least this long. */
        checkSec: z.number().min(0),
        /** Dropping off a roof onto a platform, the coupling or a ledge (a short jump, or walking off a roof end) alerts every guard in the car you land on (Devlin, PR #61). Off with \`enabled\` too. */
        landedCar: z.boolean(),
      }).strict(),
      /**
       * Slipping on curves: the curve's pull (train speed² x curvature) times your share of top roof
       * speed at thresholdTilesPerSec2 or more starts a slip; you slide outward at slideTilesPerSec
       * until you push the other way for leanSec; then no slip for cooldownSec.
       */
      slip: z.object({
        /** Fast curves can make you slip on a roof. */
        enabled: z.boolean(),
        /** The curve pull, times your share of top roof speed, that starts a slip. */
        thresholdTilesPerSec2: z.number().min(0),
        /** How fast a slip slides you toward the outside edge. */
        slideTilesPerSec: z.number().min(0),
        /** Push against the slide this long to recover. */
        leanSec: z.number().min(0),
        /** No new slip for this long after one ends. */
        cooldownSec: z.number().min(0),
        /** Guards on a roof slip too (Devlin, PR #36 playtest): the same pull test at their pace, sliding outward for guardCatchSec before they catch themselves; they never fall. */
        guards: z.boolean(),
        /** How long a slipping guard slides before catching themselves. */
        guardCatchSec: z.number().min(0),
      }).strict(),
      /**
       * A roof hatch in the middle of a car (core loop PR): E on the roof over it drops you in,
       * staggering for dropStumbleSec like any drop, and E under it inside climbs out. Guards use ladders only.
       */
      hatch: z.object({
        /** Which cars have one: \`prize\`, the cars a prize was placed in at commit; \`all\`; or \`none\`. */
        cars: z.enum(['prize', 'all', 'none']),
        /** The chance each of those cars really gets one, rolled per run (Devlin, PR #68: half the prize cars). */
        share: z.number().min(0).max(1),
        /** How long going through a hatch takes, either way. */
        climbSec: z.number().min(0),
        /** E works within this distance of the hatch. */
        reachTiles: positive,
      }).strict(),
    }).strict(),
  }).strict(),
  /** Light guards (phase 2 M3): patrol, sight cone and noise, unaware to suspicious to alert; no combat yet. */
  ai: z.object({
    /** guards variant group: false puts no guards on any train, for testing the train without them (on when absent). */
    guardsEnabled: z.boolean().optional(),
    /** guardCatch variant group: \`heat-only\` guards only raise heat; \`thrown-off\` alert guards chase and throw the player off the train. */
    guardCatch: z.enum(['heat-only', 'thrown-off']),
    /** Walking a patrol route, and going back to it or to the post. */
    patrolSpeedTilesPerSec: positive,
    /** Pause at each end of a route that is not a loop. */
    patrolPauseSec: z.number().min(0),
    /** An alert guard's chase under guardCatch \`thrown-off\` (the player walks at half player.speedTilesPerSec and runs at full). */
    chaseSpeedTilesPerSec: positive,
    /** How fast a guard turns to face where it walks or what it noticed. */
    turnRateDegPerSec: positive,
    /** The sight cone; cells with blocksSight stop it. */
    sight: z.object({
      /** How far a guard sees. */
      rangeTiles: positive,
      /** How far a guard out on a ledge sees. */
      ledgeRangeTiles: positive,
      /** Half the cone's angle (90 sees everything in front, 180 all around). */
      coneHalfAngleDeg: z.number().gt(0).max(180),
      /** A cell with at least this \`cover\` between a guard and a crouched player blocks the guard's sight of them (crates 0.5, barrels 0.4). */
      crouchCoverMin: z.number().min(0),
    }).strict(),
    /** Footsteps carry this far walking, running and crouching, times the noise of the cell the player is on. */
    noise: z.object({
      /** How far walking carries. */
      walkRadiusTiles: z.number().min(0),
      /** How far running carries. */
      runRadiusTiles: z.number().min(0),
      /** How far crouching carries. */
      crouchRadiusTiles: z.number().min(0),
      /** How far searching loot carries (holding E on a slot), crouched or not. */
      searchRadiusTiles: z.number().min(0),
      /** How far the stumble after a good landing carries, moving or not (Devlin, 2026-10-20: loud, like running). */
      stumbleRadiusTiles: z.number().min(0),
      /** How far whistling for your horse (F aboard) carries, for whistleSec (Devlin, PR #68 playtest: about a loot search; 0 is silent). */
      whistleRadiusTiles: z.number().min(0),
      /** How long the whistle's noise lasts. */
      whistleSec: z.number().min(0),
    }).strict(),
    /** A suspicious guard that keeps seeing the player this long goes alert and raises the alarm. */
    alertAfterSec: z.number().min(0),
    /** A suspicious guard with no sight or sound of the player this long goes back to unaware. */
    calmSec: z.number().min(0),
    /** An alert guard that has not seen or heard the player this long drops back to suspicious. */
    alertCalmSec: z.number().min(0),
    /** A chasing guard that has not seen or heard the player this long gives up the chase: it stays alert and searches where it last knew they were. */
    loseSightSec: z.number().min(0),
    /** An alert, chasing guard this close catches the player (guardCatch \`thrown-off\`). */
    catchRangeTiles: positive,
    /** Share of carried items lost when a guard throws the player off, rounded up, picked at random (0 keeps everything). */
    thrownOffLootShare: z.number().min(0).max(1),
    /** Share of max health a guard throw-off costs (stakes PR); falls and failed jumps use \`boarding.failure.damageFraction\`. */
    thrownOffDamageFraction: fraction,
    /** The share of carried loot lost when a trackside rock knocks the player off a ledge. */
    fellLootShare: z.number().min(0).max(1),
    /** The share of carried loot lost in a fall off the roof: a bad gap jump or a slip (all of it by default, Devlin's issue #85 answer). */
    roofFallLootShare: z.number().min(0).max(1),
    /** A suspicious guard whose sighting or sound was outside the car (platform, coupling, ledge) walks out to look there. */
    suspiciousStepOutside: z.boolean(),
    /** A suspicious guard walks toward where it saw or heard the player instead of standing and staring. */
    suspiciousApproach: z.boolean(),
    /**
     * Heat bands scale every guard on the train (phase 2 M6b, G34, G49, G53): one entry per band,
     * low / mid / high (\`heat.bandEdgeShares\`), added to or multiplying the values above. In-car
     * sight \`sight.rangeTiles\` + sightBonusTiles (ledge range and cone angle unchanged); \`calmSec\` +
     * calmBonusSec (a suspicious guard's calm-down); \`alertCalmSec\` + searchBonusSec (an alert guard
     * that lost you searches this much longer before it gives up, 3 / 4 / 5 s with the defaults);
     * hearing (how far your noise reaches it) x hearingScale; chase speed + chaseBonusTilesPerSec. roundsBonusShare is added to the share of patrolling guards on rounds (\`ai.rounds.share\`).
     */
    /**
     * Guards chasing you no faster than you can go (Devlin, PR #68 playtest: guards outside the car
     * outran a player carrying loot, worse at high heat). With several players, the fastest counts.
     */
    matchPlayerSpeed: z.object({
      /** Out on a platform, ledge, coupling or roof, a guard goes no faster than scale x the speed the player could go there now, slowed by what they carry (not by crouching or searching). */
      outside: z.boolean(),
      /** The same cap inside the cars. */
      inside: z.boolean(),
      /** The guard's cap as a share of the player's speed. */
      scale: positive,
    }).strict(),
    heatGuards: z.object({
      /** Heat bands change the guards. Off, every guard plays at the low band at any heat. */
      enabled: z.boolean(),
      /** In-car sight added per band, low / mid / high, in tiles. Ledge and roof sight don't change. */
      sightBonusTiles: band(z.number().min(0)),
      /** Seconds added per band to a suspicious guard's calm-down (\`ai.calmSec\`). */
      calmBonusSec: band(z.number().min(0)),
      /** Seconds added per band to the search after an alert guard loses you (\`ai.alertCalmSec\`). */
      searchBonusSec: band(z.number().min(0)),
      /** How far your noise reaches a guard, multiplied per band. */
      hearingScale: band(positive),
      /** Chase speed added per band, in tiles per second. */
      chaseBonusTilesPerSec: band(z.number().min(0)),
      /** Share of patrolling guards added to \`ai.rounds.share\` per band: unaware guards join rounds as heat rises. */
      roundsBonusShare: band(z.number().min(0)),
    }).strict(),
    /**
     * A guard that goes alert remembers you for the rest of the run, that guard only (G49, G50): its
     * in-car sight gets sightBonusTiles more and its hearing x hearingScale, on top of the band. No
     * change to chase. A new train (Tab) brings fresh guards.
     */
    guardMemory: z.object({
      /** An alerted guard remembers you for the rest of the run (red eye). */
      enabled: z.boolean(),
      /** Extra in-car sight, in tiles, for a guard that remembers you. */
      sightBonusTiles: z.number().min(0),
      /** Hearing multiplier for a guard that remembers you, on top of the band. */
      hearingScale: positive,
    }).strict(),
    /**
     * Searching where they lost you (Devlin, PR #58 playtest): an alert guard that loses you always
     * walks to the last spot it saw or heard you, and does not calm down on the way (up to
     * \`reachTimeoutSec\`). There it looks around for \`lookAroundSec\` (+ the band's \`heatGuards.searchBonusSec\`):
     * it checks up to \`maxSpots\` hiding places within \`radiusTiles\` of that spot, nearest first, at
     * \`speedTilesPerSec\`, peeking \`peekSec\` at each, then sweeps where it stands until the time is up.
     * Only then can it calm down. \`places\` picks the kinds of hiding place. Off, an alert guard that
     * loses you walks to the spot and sweeps there until \`alertCalmSec\` runs out, as before.
     */
    search: z.object({
      /** Guards that lose you check the last spot and look round the hiding places near it. */
      enabled: z.boolean(),
      /** A guard that remembers you (\`guardMemory\`) also checks and searches when it is only suspicious (heard or glimpsed you). */
      whenSuspicious: z.boolean(),
      /** A guard that hears a distraction rock land searches round where it landed the same way (Devlin, PR #68). */
      distractions: z.boolean(),
      /** How long the look-around lasts once it reaches the last spot, before heat bands add \`heatGuards.searchBonusSec\`. */
      lookAroundSec: z.number().min(0),
      /** How long it may take to reach the last spot before it gives up and looks around where it is. */
      reachTimeoutSec: z.number().min(0),
      /** How far (walking steps from the last spot) it goes to check hiding places. */
      radiusTiles: z.number().min(0),
      /** How many hiding places it checks at most. */
      maxSpots: z.number().int().min(0),
      /** How long it looks each way at a hiding place: a doorway has one way (out), a platform by the gap three (across to the next car, then along each side). */
      peekSec: z.number().min(0),
      /** After the look-around, until it calms down: \`stand\` still where it is, facing the way it last looked, or keep turning to \`sweep\` back and forth. */
      afterSearch: z.enum(['stand', 'sweep']),
      /** How fast it turns while sweeping back and forth, in degrees per second (its full turn rate is \`ai.turnRateDegPerSec\`). */
      sweepTurnRateDegPerSec: z.number().min(0),
      /** How long it turns one way before turning back while sweeping. */
      sweepSec: z.number().min(0),
      /** Its pace while searching (patrol 1.5, chase 4). */
      speedTilesPerSec: positive,
      /** Which hiding places it checks. */
      places: z.object({
        /** Doorways: it steps out of a door (end or side), looks out, then both ways along the platform or ledge. */
        doors: z.boolean(),
        /** The gap between cars: it steps onto the coupling and looks both ways along the sides. */
        gaps: z.boolean(),
        /** Low cover inside (crates, barrels, benches): it stands beside it and looks past it at both sides, where you would crouch. */
        cover: z.boolean(),
      }).strict(),
    }).strict(),
    /**
     * Rounds between cars (Devlin, 2026-10-28): this share of the guards that have a patrol route walk
     * rounds instead, through the end doors and over the platforms to a stop in each car up to
     * \`reachCars\` either side of their own (cars with guard spawns or routes only), pausing \`pauseSec\`
     * at each stop, then back. 0 keeps every guard in its own car. With chance \`walkerChance\` a train
     * also gets one walker: a patrolling guard whose rounds take in every car it can reach, end to end.
     * A train type's \`guards.rounds\` overrides any of share, reachCars and walkerChance.
     */
    rounds: z.object({
      /** Share of the guards with a patrol route that walk rounds to the next cars instead (0 keeps every guard in its own car). */
      share: z.number().min(0).max(1),
      /** How many cars either side of its own a guard's rounds go. */
      reachCars: z.number().int().min(0),
      /** Chance a train has one walker: a patrolling guard whose rounds take in every guarded car, end to end. */
      walkerChance: z.number().min(0).max(1),
      /** Pause at each stop of a guard's rounds, looking along the car toward the next stop. */
      pauseSec: z.number().min(0),
      /** The walker's pace; the patrol pace by default, since faster felt wrong (Devlin, PR #51 playtest). */
      walkerSpeedTilesPerSec: positive,
    }).strict(),
    /**
     * Guards stop to talk (Devlin, PR #51 playtest): a calm guard on rounds that comes within
     * \`rangeTiles\` of another calm guard stops with it for \`durationSec\`, both facing each other, their sight
     * reaching only \`sightScale\` as far. No talk again for \`cooldownSec\` after.
     */
    talk: z.object({
      /** Guards on rounds stop to talk to the guards they meet. */
      enabled: z.boolean(),
      /** How close two guards come before they stop to talk. */
      rangeTiles: positive,
      /** How long they talk. */
      durationSec: z.number().min(0),
      /** How long after a talk before that guard talks again. */
      cooldownSec: z.number().min(0),
      /** A talking guard's sight range, as a share of its usual range. */
      sightScale: z.number().min(0).max(1),
    }).strict(),
  }).strict(),
}).strict();
export type Game = z.infer<typeof GameSchema>;

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase id with dashes');

export const VariantSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  group: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/, 'camelCase group name'),
  label: z.string(),
  /** One line on what this variant does, shown in the experiment editor. */
  help: z.string().optional(),
  question: z.string(),
  patch: z.record(z.unknown()),
}).strict();
export type Variant = z.infer<typeof VariantSchema>;

export const PresetSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  /** A preset to build on: its variants and values apply first, and this preset's replace them. */
  extends: id.optional(),
  /** Exactly one variant per group, counting the ones inherited through \`extends\`. */
  variants: z.record(z.string()),
  /**
   * Variant picks for one map only, by map id, e.g. \`{ "alpha-flats": { "trainMix": "all-mail" } }\`.
   * They replace \`variants\` when the game runs that map; a group a preset further down the \`extends\`
   * chain picks in its own \`variants\` is no longer replaced, and \`?v=\` on the URL always wins.
   */
  mapVariants: z.record(z.record(z.string())).optional(),
  /** Config values for one map only, by map id, merged over \`values\` (and every preset's \`values\`) when the game runs that map; \`?set=\` still wins. */
  mapValues: z.record(z.record(z.unknown())).optional(),
  /** Plain config values this preset sets, as a partial game.json tree (numbers are values, not variants). */
  values: z.record(z.unknown()).optional(),
}).strict();
export type Preset = z.infer<typeof PresetSchema>;
`,ge="alpha-default",sk="line",Pk="alpha-flats",Ot=t=>Object.entries(t).sort(([e],[n])=>e.localeCompare(n)).map(([e,n])=>({file:e,data:n.default})),ee=_c({base:{file:"base/game.json",data:it},catalogs:{cellTypes:{file:"base/cell-types.json",data:B1},items:{file:"base/items.json",data:U1},lootTables:{file:"base/loot-tables.json",data:Y1},carTemplates:{file:"base/car-templates.json",data:tk}},variants:Ot(Object.assign({"../../../packages/content/variants/boarding-failure-time-and-damage.json":Mc,"../../../packages/content/variants/boarding-failure-time-only.json":Lc,"../../../packages/content/variants/collision-damage-off.json":Hc,"../../../packages/content/variants/collision-damage-on.json":Nc,"../../../packages/content/variants/guard-catch-heat-only.json":Gc,"../../../packages/content/variants/guard-catch-thrown-off.json":Fc,"../../../packages/content/variants/guards-none.json":Uc,"../../../packages/content/variants/guards-on.json":Jc,"../../../packages/content/variants/handling-model-arcade-boost.json":Qc,"../../../packages/content/variants/handling-model-arcade.json":ed,"../../../packages/content/variants/loot-carry-limit-and-slowdown.json":nd,"../../../packages/content/variants/loot-carry-unlimited.json":ad,"../../../packages/content/variants/mount-spill-heaviest.json":rd,"../../../packages/content/variants/mount-spill-random.json":ld,"../../../packages/content/variants/mount-spill-share.json":dd,"../../../packages/content/variants/steering-heading.json":ud,"../../../packages/content/variants/steering-screen.json":pd,"../../../packages/content/variants/throttle-model-coast.json":gd,"../../../packages/content/variants/throttle-model-cruise.json":wd,"../../../packages/content/variants/throttle-model-hold.json":vd,"../../../packages/content/variants/timer-off.json":_d,"../../../packages/content/variants/timer-on.json":Td,"../../../packages/content/variants/train-clock-fixed-countdown.json":xd,"../../../packages/content/variants/train-clock-next-town.json":jd,"../../../packages/content/variants/train-mix-all-mail.json":Rd,"../../../packages/content/variants/train-mix-map.json":Cd,"../../../packages/content/variants/train-mix-mixed.json":Ad,"../../../packages/content/variants/train-mix-mostly-blank.json":Md,"../../../packages/content/variants/train-switch-auto.json":Ld,"../../../packages/content/variants/train-switch-key.json":Hd})),presets:Ot(Object.assign({"../../../packages/content/presets/alpha-default.json":Nd,"../../../packages/content/presets/big-windows.json":Gd,"../../../packages/content/presets/combat-test.json":Fd,"../../../packages/content/presets/doors-both-sides.json":Ud,"../../../packages/content/presets/doors-only.json":Jd,"../../../packages/content/presets/fall-test.json":Qd,"../../../packages/content/presets/fixed-clock.json":eh,"../../../packages/content/presets/guards-home.json":nh,"../../../packages/content/presets/heat-bands-only.json":ah,"../../../packages/content/presets/heat-guards-off.json":rh,"../../../packages/content/presets/heat-harsh.json":lh,"../../../packages/content/presets/heat-only.json":dh,"../../../packages/content/presets/long-train.json":uh,"../../../packages/content/presets/map-trains.json":ph,"../../../packages/content/presets/medium-run.json":gh,"../../../packages/content/presets/mount-meter-wide.json":wh,"../../../packages/content/presets/no-boost.json":vh,"../../../packages/content/presets/no-carry-limit.json":_h,"../../../packages/content/presets/roguelite.json":Th,"../../../packages/content/presets/roof-edge-test.json":xh,"../../../packages/content/presets/short-day.json":jh,"../../../packages/content/presets/slow-search.json":Rh,"../../../packages/content/presets/small-cars.json":Ch,"../../../packages/content/presets/spill-heaviest.json":Ah,"../../../packages/content/presets/spill-random.json":Mh,"../../../packages/content/presets/spill-share.json":Lh,"../../../packages/content/presets/start-aboard.json":Hh,"../../../packages/content/presets/train-walker.json":Nh,"../../../packages/content/presets/wanted-3.json":Gh,"../../../packages/content/presets/wanted-decay-none.json":Fh,"../../../packages/content/presets/wanted-decay-per-day.json":Uh,"../../../packages/content/presets/wanted-decay-quiet.json":Jh}))});function Rk(t=location.search){const e=new URLSearchParams(t),n={};for(const d of e.getAll("v")){const[h,m]=d.split(":");h&&m&&(n[h]=m)}const s=e.getAll("set"),a=e.get("wanted");a!==null&&a!==""&&s.push(`wanted.forceLevel=${a}`);const o=e.get("map")||sk,i=Ne(ee,{preset:e.get("preset")??ge,map:o,variants:n,overrides:Tc(s)}),l=e.get("seed")||Math.random().toString(36).slice(2,10);return{config:i,seed:l}}function Ok(t){return Ne(ee,{preset:t.preset,variants:t.variants,overrides:t.overrides})}const Ck=()=>[...ee.presets.keys()].sort(),Vk=()=>rk().map(([t,e])=>{var s;const n=e.map(a=>ee.variants.get(`${t}:${a}`));return{group:t,name:lt(t),question:((s=n[0])==null?void 0:s.question)??"",options:n.map(a=>({id:a.id,label:a.label,help:a.help??""}))}}),lt=t=>t==="ai"?"AI":t.replace(/([a-z0-9])([A-Z])/g,"$1 $2").toLowerCase().replace(/^./,e=>e.toUpperCase());function Ak(t){if(!t)return"";const e=bc(Ft(t));let n=it;for(const s of t.split("."))n=n&&typeof n=="object"?n[s]:void 0;return n===void 0||typeof n=="object"?e:`${e} · game.json has ${JSON.stringify(n)}`}const Re=wc(nk);function ak(t){const e=t.split(".");if(Re.has(t))return Re.get(t);for(let n=0;n<e.length;n++){const s=[...e.slice(0,n),"*",...e.slice(n+1)].join(".");if(Re.has(s))return Re.get(s)}return""}const ok=t=>t.split(".").map(lt).join(" › ");function Dk(t){const e=Ft(t);return(e==null?void 0:e.kind)==="choice"?e.options:(e==null?void 0:e.kind)==="boolean"?["true","false"]:[]}const rk=()=>[...ee.groups].sort(([t],[e])=>t.localeCompare(e)).map(([t,e])=>[t,[...e].sort()]),Mk=Object.entries(Object.assign({"../../../packages/content/playtests/big-windows.json":ru,"../../../packages/content/playtests/caboose-early.json":fu,"../../../packages/content/playtests/caboose-guard.json":$u,"../../../packages/content/playtests/camp-stash.json":Du,"../../../packages/content/playtests/cancel-cost.json":Bu,"../../../packages/content/playtests/combat-test.json":em,"../../../packages/content/playtests/day-length.json":cm,"../../../packages/content/playtests/distraction-rocks.json":ym,"../../../packages/content/playtests/fall-cost.json":Rm,"../../../packages/content/playtests/gentler-wanted.json":Hm,"../../../packages/content/playtests/getaway-stakes.json":Km,"../../../packages/content/playtests/guard-catch.json":op,"../../../packages/content/playtests/guard-pace.json":fp,"../../../packages/content/playtests/guard-rounds.json":xp,"../../../packages/content/playtests/guard-search.json":Dp,"../../../packages/content/playtests/guards-near-openings.json":Bp,"../../../packages/content/playtests/guards-talk.json":nf,"../../../packages/content/playtests/heat-guards.json":pf,"../../../packages/content/playtests/heavy-prizes.json":Tf,"../../../packages/content/playtests/horse-boost.json":Af,"../../../packages/content/playtests/horse-pace-clock.json":Bf,"../../../packages/content/playtests/horse-pathing.json":ng,"../../../packages/content/playtests/horse-unstick.json":mg,"../../../packages/content/playtests/last-train.json":_g,"../../../packages/content/playtests/life-permadeath.json":Vg,"../../../packages/content/playtests/line-stretches.json":Gg,"../../../packages/content/playtests/loot-at-risk.json":eb,"../../../packages/content/playtests/loot-heat.json":db,"../../../packages/content/playtests/medium-run-countdown.json":vb,"../../../packages/content/playtests/mount-loss-readable.json":Ob,"../../../packages/content/playtests/mount-meter.json":Nb,"../../../packages/content/playtests/mount-spill.json":Xb,"../../../packages/content/playtests/peek-next-car.json":cw,"../../../packages/content/playtests/prize-stakes.json":yw,"../../../packages/content/playtests/quiet-boarding.json":Pw,"../../../packages/content/playtests/roof-fall-alert.json":Hw,"../../../packages/content/playtests/roof-hatch.json":Jw,"../../../packages/content/playtests/rounds-tuning.json":iy,"../../../packages/content/playtests/score-robbery-bonus.json":gy,"../../../packages/content/playtests/side-ladder-meter.json":$y,"../../../packages/content/playtests/steering.json":Dy,"../../../packages/content/playtests/throttle-model.json":By,"../../../packages/content/playtests/time-aboard-heat.json":tv,"../../../packages/content/playtests/town-law.json":dv,"../../../packages/content/playtests/town-pace.json":kv,"../../../packages/content/playtests/town-quiet.json":Rv,"../../../packages/content/playtests/town-spacing.json":Iv,"../../../packages/content/playtests/town-witness.json":Qv,"../../../packages/content/playtests/train-approach.json":c0,"../../../packages/content/playtests/train-clock.json":v0,"../../../packages/content/playtests/train-length-bt06.json":R0,"../../../packages/content/playtests/wanted-decay.json":I0,"../../../packages/content/playtests/wanted-guards.json":Y0,"../../../packages/content/playtests/whistle-noise.json":i1})).flatMap(([t,e])=>{const n=ot.safeParse(e);return n.success||console.warn(`${t}: not a valid experiment`,n.error.issues[0]),n.success?[n.data]:[]}).sort((t,e)=>t.title.localeCompare(e.title)),Oe=new Map;function nt(t){if(!Oe.has(t))try{Oe.set(t,Ne(ee,{preset:t}).variants)}catch{Oe.set(t,null)}return Oe.get(t)}function ik(t){const e=nt(t.preset)??{};return[...t.preset!==ge?[t.preset]:[],...Object.entries(t.variants).filter(([n,s])=>e[n]!==s).sort().map(([n,s])=>`${n}:${s}`),...rt(t.overrides??{}).sort().map(n=>n.replace(/="([^"]*)"$/,"=$1")),...t.map?[`map ${t.map}`]:[]]}function Ek(t){const e=nt(t.preset)??{},n=(a,o)=>{const i=ee.variants.get(`${a}:${o}`);return{text:`${lt(a)}: ${(i==null?void 0:i.label)??o}`,...i!=null&&i.help?{help:i.help}:{}}},s=[...t.preset!==ge?[{text:`preset ${t.preset}`}]:[],...t.preset!==ge?Object.entries(e).filter(([a,o])=>(nt(ge)??{})[a]!==o&&!(a in t.variants)).sort().map(([a,o])=>n(a,o)):[],...Object.entries(t.variants).filter(([a,o])=>e[a]!==o).sort().map(([a,o])=>n(a,o)),...rt(t.overrides??{}).sort().map(a=>{const o=a.slice(0,a.indexOf("=")),i=ak(o);return{text:`${ok(o)} = ${a.slice(a.indexOf("=")+1).replace(/^"([^"]*)"$/,"$1")}`,help:`${o}${i?`: ${i}`:""}`}}),...t.map?[{text:`map ${t.map}`}]:[]];return s.length?s:[{text:"default"}]}const Lk=t=>ik(t).join(", ")||"default";function qk(t){try{return Ne(ee,t),null}catch(e){return e.message}}const Hk=()=>[...Object.keys(Object.assign({"../../../packages/content/base/maps/alpha-flats.json":()=>jt(()=>import("./alpha-flats-Cenu1rDz.js"),[],import.meta.url),"../../../packages/content/base/maps/rock-cut.json":()=>jt(()=>import("./rock-cut-UQYRObRl.js"),[],import.meta.url)})).map(t=>t.replace(/^.*\/|\.json$/g,"")).sort(),"gen","line"];function Ik(){const t=[],e=(n,s)=>{if(n&&typeof n=="object"&&!Array.isArray(n))for(const[a,o]of Object.entries(n))e(o,s?`${s}.${a}`:a);else s&&s!=="schemaVersion"&&t.push(s)};return e(it,""),t.sort()}const nl="train-robber-experiments",sl="train-robber-experiment-bases",al="train-robber-experiment-answers",Nk=[{key:"next",label:"What would you try next time?"},{key:"prize",label:"Did you see a prize or route you left behind?"},{key:"again",label:"Did you want to go again? Why?"},{key:"notes",label:"Other notes on this experiment"}],Wk=()=>({answer:"",next:"",prize:"",again:"",notes:""}),N=()=>{try{return globalThis.localStorage??null}catch{return null}};function me(t,e){try{return JSON.parse((e==null?void 0:e.getItem(t))??"null")}catch{return null}}function pe(t,e,n){try{n==null||n.setItem(t,JSON.stringify(e))}catch{}}function Gk(t=N()){const e=me(nl,t);return Array.isArray(e)?e.flatMap(n=>{const s=ot.safeParse(n);return s.success?[s.data]:[]}):[]}function Bk(t,e=N()){pe(nl,t,e)}function Fk(t=N()){const e=me(sl,t),n={};if(e&&typeof e=="object")for(const[s,a]of Object.entries(e)){const o=Bt.safeParse(a);o.success&&(n[s]=o.data)}return n}function Zk(t,e=N()){pe(sl,t,e)}function Uk(t=N()){const e=me(al,t);return e&&typeof e=="object"?e:{}}function Kk(t,e=N()){pe(al,t,e)}function Ie(t){return Array.isArray(t)?`[${t.map(Ie).join(",")}]`:t&&typeof t=="object"?`{${Object.keys(t).sort().filter(e=>t[e]!==void 0).map(e=>`${JSON.stringify(e)}:${Ie(t[e])}`).join(",")}}`:JSON.stringify(t)}const lk=(t,e)=>Ie(t)===Ie(e);function ol(t){let e="";for(const n of new TextEncoder().encode(JSON.stringify(t)))e+=String.fromCharCode(n);return btoa(e).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}function Jk(t){let e;try{const n=atob(t.replace(/-/g,"+").replace(/_/g,"/"));e=JSON.parse(new TextDecoder().decode(Uint8Array.from(n,s=>s.charCodeAt(0))))}catch{throw new Error("the link is cut short or not an experiment")}return ck(e)}function ck(t){const e=ot.safeParse(t);if(!e.success){const n=e.error.issues[0];throw new Error(`not a valid experiment (${n.path.join(".")||"root"}: ${n.message})`)}return e.data}function dk(t,e,n=Math.random){const s=t.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,32)||"experiment";for(;;){const a=`${s}-${Math.floor(n()*1679616).toString(36).padStart(4,"0")}`;if(!e.has(a))return a}}function hk(t,e,n){if(n.has(t.id))return"repo";const s=e.find(a=>a.id===t.id);return s?lk(s,t)?"same":"conflict":"new"}function Yk(t,e,n,s,a=Math.random){const o=hk(t,e,n);if(o==="repo"||o==="same")return{own:[...e],id:t.id,kind:o};if(o==="new")return{own:[...e,t],id:t.id,kind:o};if(s)return{own:e.map(l=>l.id===t.id?t:l),id:t.id,kind:o};const i=dk(t.title,new Set([...e.map(l=>l.id),...n]),a);return{own:[...e,{...t,id:i,title:`${t.title} (shared)`.slice(0,80)}],id:i,kind:o}}const uk="alpha-flats";function Qk(t,e,n,s,a){const o=t.setups.find(d=>d.id===e);if(!o)throw new Error(`experiment ${t.id} has no setup ${e}`);const i=fc(n,o),l=new URLSearchParams;l.set("preset",i.preset);for(const[d,h]of Object.entries(i.variants).sort())l.append("v",`${d}:${h}`);for(const d of gc(i.set))l.append("set",d);return l.set("map",i.map??uk),l.set("exp",t.id),l.set("setup",e),a&&l.set("pr",String(a)),s&&l.set("xp",ol(n===t.base?t:{...t,...n?{base:n}:{}})),`?${l}`}function Xk(t,e){return e?`?exp=${encodeURIComponent(t.id)}`:`?xp=${ol(t)}`}function e_(t){const e=Number(t);return t&&Number.isInteger(e)&&e>0?e:void 0}const rl="train-robber-excluded-runs";function t_(t=N()){const e=me(rl,t);return new Set(Array.isArray(e)?e.filter(n=>typeof n=="string"):[])}function n_(t,e=N()){pe(rl,[...t],e)}const il="train-robber-deleted-experiments";function mk(t=N()){const e=me(il,t);return new Set(Array.isArray(e)?e.filter(n=>typeof n=="string"):[])}function pk(t,e=N()){pe(il,[...t],e)}function s_(t,e=N()){const n=mk(e);n.delete(t)&&pk(n,e)}const ll="train-robber-experiment-status";function a_(t=N()){const e=me(ll,t),n={};if(e&&typeof e=="object")for(const[s,a]of Object.entries(e))(a==="open"||a==="done")&&(n[s]=a);return n}function o_(t,e=N()){pe(ll,t,e)}const cl="train-robber-tester";function r_(){try{return localStorage.getItem(cl)??""}catch{return""}}function i_(t){try{localStorage.setItem(cl,t)}catch{}}export{jt as $,Ak as A,Dk as B,Jk as C,Wk as D,dc as E,Nk as F,$k as G,Bk as H,mk as I,pk as J,Zk as K,Xk as L,Kk as M,hk as N,Yk as O,s_ as P,xk as Q,zk as R,Ek as S,Qk as T,o_ as U,Lk as V,ul as W,vk as X,kk as Y,_k as Z,yk as _,Fk as a,wk as a0,gk as a1,ec as a2,Ql as a3,Xl as a4,ac as a5,bk as a6,Sk as a7,sk as a8,Tk as a9,Ok as aa,Pk as ab,Rk as ac,Ut as ad,Uk as b,a_ as c,e_ as d,t_ as e,i_ as f,r_ as g,Vc as h,jk as i,n_ as j,Ck as k,Gk as l,Hk as m,dk as n,Cc as o,ck as p,Ik as q,Mk as r,rt as s,ok as t,ak as u,Vk as v,fc as w,qk as x,Tc as y,gc as z};
