import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  query, 
  where, 
  onSnapshot,
  Timestamp,
  setDoc,
  deleteDoc,
  orderBy,
  limit
} from 'firebase/firestore';
import { db, auth } from '../firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const api = {
  // Users
  async getUserProfile(uid: string) {
    const path = `users/${uid}`;
    try {
      const docSnap = await getDoc(doc(db, 'users', uid));
      return docSnap.exists() ? docSnap.data() : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async getUsers() {
    const path = 'users';
    try {
      const snap = await getDocs(collection(db, path));
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Pharmacies
  async getPharmacyById(id: string) {
    const path = `pharmacies/${id}`;
    try {
      const docSnap = await getDoc(doc(db, 'pharmacies', id));
      return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async updatePharmacy(id: string, data: Partial<any>) {
    const path = `pharmacies/${id}`;
    try {
      const docRef = doc(db, 'pharmacies', id);
      await updateDoc(docRef, {
        ...data,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async getPharmacies(filters: { verificationStatus?: string; city?: string; sellerId?: string } = {}) {
    const path = 'pharmacies';
    try {
      let q = query(collection(db, path));
      if (filters.verificationStatus) q = query(q, where('verificationStatus', '==', filters.verificationStatus));
      if (filters.city) q = query(q, where('address.city', '==', filters.city));
      if (filters.sellerId) q = query(q, where('sellerId', '==', filters.sellerId));
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Inventory
  async getInventory(pharmacyId: string) {
    const path = 'inventory';
    try {
      const q = query(collection(db, path), where('pharmacyId', '==', pharmacyId));
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Medicines
  async getMedicinesByPharmacy(pharmacyId: string) {
    const path = 'seller_medicines';
    try {
      const q = query(collection(db, path), where('pharmacyId', '==', pharmacyId));
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async getMedicineMaster(id: string) {
    const path = `medicines/${id}`;
    try {
      const docSnap = await getDoc(doc(db, 'medicines', id));
      return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async getMedicines() {
    const path = 'medicines';
    try {
      const snap = await getDocs(collection(db, path));
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Orders
  async createOrder(orderData: any) {
    const path = 'orders';
    try {
      const docRef = await addDoc(collection(db, path), {
        ...orderData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async getOrders(filters: { customerId?: string; pharmacyId?: string; status?: string } = {}) {
    const path = 'orders';
    try {
      let q = query(collection(db, path), orderBy('createdAt', 'desc'));
      if (filters.customerId) q = query(q, where('customerId', '==', filters.customerId));
      if (filters.pharmacyId) q = query(q, where('pharmacyId', '==', filters.pharmacyId));
      if (filters.status) q = query(q, where('status', '==', filters.status));
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async updateOrder(orderId: string, data: any) {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        ...data,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // Delivery
  async createDeliveryAssignment(data: any) {
    const path = 'deliveryAssignments';
    try {
      const docRef = await addDoc(collection(db, path), {
        ...data,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateDeliveryAssignment(id: string, data: any) {
    const path = `deliveryAssignments/${id}`;
    try {
      const docRef = doc(db, 'deliveryAssignments', id);
      await updateDoc(docRef, {
        ...data,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async acceptOrder(orderId: string, deliveryStaffId: string) {
    try {
      // 1. Update Order Status
      await this.updateOrder(orderId, { 
        status: 'on_the_way',
        deliveryStaffId: deliveryStaffId
      });

      // 2. Create Delivery Assignment
      const path = 'deliveryAssignments';
      await addDoc(collection(db, path), {
        orderId,
        deliveryStaffId,
        status: 'picked_up',
        assignedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'deliveryAssignments');
      return false;
    }
  },

  async getDeliveryAssignments(filters: { deliveryStaffId?: string; status?: string } = {}) {
    const path = 'deliveryAssignments';
    let q = query(collection(db, path));
    if (filters.deliveryStaffId) q = query(q, where('deliveryStaffId', '==', filters.deliveryStaffId));
    if (filters.status) q = query(q, where('status', '==', filters.status));
    
    const snap = await getDocs(q);
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  // Real-time listeners
  subscribeToOrders(filters: { customerId?: string; pharmacyId?: string }, callback: (orders: any[]) => void) {
    const path = 'orders';
    let q = query(collection(db, path), orderBy('createdAt', 'desc'));
    if (filters.customerId) q = query(q, where('customerId', '==', filters.customerId));
    if (filters.pharmacyId) q = query(q, where('pharmacyId', '==', filters.pharmacyId));
    
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  },

  // Notifications
  async getNotifications(userId: string) {
    const path = 'notifications';
    try {
      const q = query(collection(db, path), where('userId', '==', userId), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  subscribeToNotifications(userId: string, callback: (notifications: any[]) => void) {
    const path = 'notifications';
    const q = query(collection(db, path), where('userId', '==', userId), orderBy('createdAt', 'desc'));
    
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    });
  },

  // Payments (Mock)
  async processPayment(data: { orderId: string; amount: number; method: string }) {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    return {
      success: true,
      transactionId: `TXN-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      amount: data.amount,
      method: data.method
    };
  },
};
