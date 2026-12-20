from datetime import datetime
from flask import Blueprint, request, jsonify
from utils.jwt_utils import jwt_required
from models import db
from models.procurement import PurchaseOrder, PurchaseOrderItem
from models.product import Product
from models.supplier import Supplier
from models.user import User
from models.inventory import InventoryLog
from models.system import AuditLog
from sqlalchemy import func, desc

procurement_bp = Blueprint('procurement_bp', __name__)

@procurement_bp.route('/', methods=['GET'])
@procurement_bp.route('', methods=['GET'])
@jwt_required
def list_procurements():
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        if page < 1:
            page = 1
        if per_page < 1:
            per_page = 20

        status = request.args.get('status')
        supplier_id = request.args.get('supplier_id', type=int)

        query = PurchaseOrder.query

        if status:
            query = query.filter(PurchaseOrder.status.ilike(status))

        if supplier_id:
            query = query.filter(PurchaseOrder.supplier_id == supplier_id)

        query = query.order_by(PurchaseOrder.order_date.desc(), PurchaseOrder.id.desc())

        pagination = query.paginate(page=page, per_page=per_page, error_out=False)

        items = []
        for po in pagination.items:
            supplier_name = po.supplier.name if po.supplier else None
            user_name = po.user.username if po.user else None
            items.append({
                'id': po.id,
                'supplier_id': po.supplier_id,
                'supplier_name': supplier_name,
                'supplier': supplier_name,
                'user_id': po.user_id,
                'user_name': user_name,
                'user': user_name,
                'order_date': po.order_date.isoformat() if po.order_date else None,
                'expected_delivery_date': po.expected_delivery_date.isoformat() if po.expected_delivery_date else None,
                'status': po.status,
                'total_cost': float(po.total_cost) if po.total_cost is not None else 0.0,
                'items_count': len(po.items)
            })

        return jsonify({
            'items': items,
            'total': pagination.total,
            'page': pagination.page,
            'per_page': pagination.per_page,
            'pages': pagination.pages
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@procurement_bp.route('/<int:id>', methods=['GET'])
@jwt_required
def get_procurement(id):
    try:
        po = PurchaseOrder.query.get(id)
        if not po:
            return jsonify({'error': 'Purchase order not found'}), 404

        supplier_name = po.supplier.name if po.supplier else None
        user_name = po.user.username if po.user else None

        items_data = []
        for item in po.items:
            prod_name = item.product.name if item.product else None
            items_data.append({
                'id': item.id,
                'purchase_order_id': item.purchase_order_id,
                'product_id': item.product_id,
                'product_name': prod_name,
                'name': prod_name,
                'quantity': item.quantity,
                'unit_cost': float(item.unit_cost) if item.unit_cost is not None else 0.0,
                'received_quantity': item.received_quantity,
                'subtotal': float(round(item.quantity * float(item.unit_cost), 2)) if item.unit_cost is not None else 0.0
            })

        return jsonify({
            'id': po.id,
            'supplier_id': po.supplier_id,
            'supplier_name': supplier_name,
            'supplier': supplier_name,
            'user_id': po.user_id,
            'user_name': user_name,
            'user': user_name,
            'order_date': po.order_date.isoformat() if po.order_date else None,
            'expected_delivery_date': po.expected_delivery_date.isoformat() if po.expected_delivery_date else None,
            'status': po.status,
            'total_cost': float(po.total_cost) if po.total_cost is not None else 0.0,
            'items_count': len(po.items),
            'items': items_data
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@procurement_bp.route('/', methods=['POST'])
@procurement_bp.route('', methods=['POST'])
@jwt_required
def create_procurement():
    data = request.json or request.get_json() or {}
    try:
        user_id = getattr(request, 'user_id', None)
        if not user_id:
            user_id = data.get('user_id')
        if not user_id:
            first_user = User.query.first()
            user_id = first_user.id if first_user else 1

        supplier_id = data.get('supplier_id')
        if not supplier_id:
            return jsonify({'error': 'supplier_id is required'}), 400

        items = data.get('items', [])
        if not items:
            return jsonify({'error': 'items array is required and cannot be empty'}), 400

        total_cost = data.get('total_cost')
        if total_cost is None or total_cost == 0:
            total_cost = sum(float(item['quantity']) * float(item['unit_cost']) for item in items)

        expected_delivery_date = None
        if data.get('expected_delivery_date'):
            try:
                expected_delivery_date = datetime.fromisoformat(data['expected_delivery_date'])
            except ValueError:
                try:
                    expected_delivery_date = datetime.strptime(data['expected_delivery_date'], "%Y-%m-%d")
                except ValueError:
                    expected_delivery_date = None

        new_po = PurchaseOrder(
            supplier_id=supplier_id,
            user_id=user_id,
            order_date=datetime.utcnow(),
            expected_delivery_date=expected_delivery_date,
            status='PENDING',
            total_cost=total_cost
        )
        db.session.add(new_po)
        db.session.flush()

        for item in items:
            po_item = PurchaseOrderItem(
                purchase_order_id=new_po.id,
                product_id=item['product_id'],
                quantity=item['quantity'],
                unit_cost=item['unit_cost'],
                received_quantity=0
            )
            db.session.add(po_item)

        audit = AuditLog(
            user_id=user_id,
            action='PURCHASE_ORDER_CREATED',
            entity_type='PurchaseOrder',
            entity_id=new_po.id,
            details=f"Created PO {new_po.id} with {len(items)} items"
        )
        db.session.add(audit)
        db.session.commit()

        return jsonify({
            "message": "Purchase order created",
            "id": new_po.id,
            "purchase_order": new_po.to_dict()
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400

@procurement_bp.route('/<int:id>/receive', methods=['PUT', 'POST'])
@jwt_required
def receive_procurement(id):
    try:
        po = PurchaseOrder.query.get(id)
        if not po:
            return jsonify({'error': 'Purchase order not found'}), 404

        if po.status == 'RECEIVED':
            return jsonify({"message": "Already received"}), 400

        po.status = 'RECEIVED'
        po.expected_delivery_date = po.expected_delivery_date or datetime.utcnow()

        user_id = getattr(request, 'user_id', None) or po.user_id

        for item in po.items:
            product = Product.query.get(item.product_id)
            if product:
                product.stock_quantity = (product.stock_quantity or 0) + item.quantity
                item.received_quantity = item.quantity

                inv_log = InventoryLog(
                    product_id=product.id,
                    transaction_type='RESTOCK',
                    quantity_changed=item.quantity,
                    new_quantity=product.stock_quantity,
                    reference_id=f"PO-{po.id}",
                    notes=f"Received PO #{po.id} from supplier #{po.supplier_id}"
                )
                db.session.add(inv_log)

        audit = AuditLog(
            user_id=user_id,
            action='PO_RECEIVED',
            entity_type='PurchaseOrder',
            entity_id=po.id,
            details=f"Purchase order #{po.id} marked as RECEIVED and inventory updated"
        )
        db.session.add(audit)

        db.session.commit()
        return jsonify({
            "message": "Purchase order received and stock updated",
            "id": po.id,
            "status": po.status
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400

@procurement_bp.route('/<int:id>/status', methods=['PUT'])
@jwt_required
def update_status(id):
    try:
        po = PurchaseOrder.query.get(id)
        if not po:
            return jsonify({'error': 'Purchase order not found'}), 404

        data = request.json or request.get_json() or {}
        new_status = data.get('status')
        if new_status:
            po.status = new_status

        user_id = getattr(request, 'user_id', None) or po.user_id
        audit = AuditLog(
            user_id=user_id,
            action='PO_STATUS_UPDATE',
            entity_type='PurchaseOrder',
            entity_id=id,
            details=f"Status changed to {po.status}"
        )
        db.session.add(audit)
        db.session.commit()
        return jsonify({"message": "Status updated successfully", "status": po.status}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400
