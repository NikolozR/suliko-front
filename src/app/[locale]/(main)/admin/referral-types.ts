/** A suliko.ge account as GET /User lists it: what the referral tree needs. */
export type User = {
  id: string;
  userName: string;
  email?: string;
  phoneNUmber?: string;
  phoneNumber?: string;
  firstName?: string;
  lastName?: string;
  roleId?: string;
  roleName?: string;
  balance?: number;
  createdAt?: string;
  lastActivityAt?: string;
  referralCode?: string;
  referredByCode?: string;
  /** A team or test account, as the API marks it. */
  isInternal?: boolean;
};
