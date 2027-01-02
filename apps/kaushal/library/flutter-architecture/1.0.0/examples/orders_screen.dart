import 'package:flutter/material.dart';

sealed class OrdersState {}
class OrdersLoading extends OrdersState {}
class OrdersFailed extends OrdersState {}
class OrdersLoaded extends OrdersState {
  OrdersLoaded(this.titles);
  final List<String> titles;
}

abstract interface class OrdersRepository {
  Future<List<String>> latest();
}

class OrdersController extends ValueNotifier<OrdersState> {
  OrdersController(this._repository) : super(OrdersLoading());
  final OrdersRepository _repository;
  bool _disposed = false;

  Future<void> load() async {
    value = OrdersLoading();
    OrdersState next;
    try {
      next = OrdersLoaded(await _repository.latest().timeout(const Duration(seconds: 10)));
    } on Exception {
      next = OrdersFailed();
    }
    if (!_disposed) value = next; // the screen may be gone by now
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, required this.repository});
  final OrdersRepository repository;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  late final OrdersController _controller = OrdersController(widget.repository);

  @override
  void initState() {
    super.initState();
    _controller.load(); // never in build
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Orders')),
        body: ValueListenableBuilder<OrdersState>(
          valueListenable: _controller,
          builder: (context, state, _) => switch (state) {
            OrdersLoading() => const Center(child: CircularProgressIndicator(semanticsLabel: 'Loading orders')),
            OrdersFailed() => Center(child: TextButton(onPressed: _controller.load, child: const Text('Could not load. Try again'))),
            OrdersLoaded(titles: []) => const Center(child: Text('No orders yet')),
            OrdersLoaded(:final titles) => ListView.builder(
                itemCount: titles.length,
                itemBuilder: (context, i) => ListTile(title: Text(titles[i])),
              ),
          },
        ),
      );
}
