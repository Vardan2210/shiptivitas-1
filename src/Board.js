import React from 'react';
import Dragula from 'dragula';
import 'dragula/dist/dragula.css';
import Swimlane from './Swimlane';
import './Board.css';

const API_URL = 'http://localhost:3001/api/v1/clients';

export default class Board extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      clients: {
        backlog: [],
        inProgress: [],
        complete: [],
      }
    }
    this.swimlanes = {
      backlog: React.createRef(),
      inProgress: React.createRef(),
      complete: React.createRef(),
    }
  }
  groupClients(list) {
    const clients = {
      backlog: [],
      inProgress: [],
      complete: [],
    };
    list.forEach(client => {
      if (client.status === 'in-progress') {
        clients.inProgress.push(client);
      } else if (client.status === 'complete') {
        clients.complete.push(client);
      } else {
        clients.backlog.push(client);
      }
    });
    const byPriority = (a, b) => a.priority - b.priority;
    clients.backlog.sort(byPriority);
    clients.inProgress.sort(byPriority);
    clients.complete.sort(byPriority);
    return clients;
  }
  loadClients() {
    return fetch(API_URL)
      .then(response => response.json())
      .then(list => this.setState({ clients: this.groupClients(list) }));
  }
  componentDidMount() {
    this.drake = Dragula([
      this.swimlanes.backlog.current,
      this.swimlanes.inProgress.current,
      this.swimlanes.complete.current,
    ]);
    this.drake.on('drop', (el, target, source, sibling) => this.handleDrop(el, target, source, sibling));
    this.loadClients();
  }
  componentWillUnmount() {
    if (this.drake) {
      this.drake.destroy();
    }
  }
  laneFor(container) {
    if (container === this.swimlanes.backlog.current) {
      return 'backlog';
    }
    if (container === this.swimlanes.inProgress.current) {
      return 'inProgress';
    }
    if (container === this.swimlanes.complete.current) {
      return 'complete';
    }
    return null;
  }
  handleDrop(el, target, source, sibling) {
    const sourceLane = this.laneFor(source);
    const targetLane = this.laneFor(target);
    if (!sourceLane || !targetLane) {
      return;
    }

    const statusByLane = {
      backlog: 'backlog',
      inProgress: 'in-progress',
      complete: 'complete',
    };
    const clients = {
      backlog: this.state.clients.backlog.slice(),
      inProgress: this.state.clients.inProgress.slice(),
      complete: this.state.clients.complete.slice(),
    };
    const cardId = el.getAttribute('data-id');
    const sameId = (client, id) => String(client.id) === String(id);
    const fromList = clients[sourceLane];
    const fromIndex = fromList.findIndex(client => sameId(client, cardId));
    if (fromIndex === -1) {
      return;
    }

    const status = statusByLane[targetLane];
    const moved = Object.assign({}, fromList[fromIndex], { status });
    fromList.splice(fromIndex, 1);

    const toList = clients[targetLane];
    let toIndex = toList.length;
    if (sibling) {
      const siblingIndex = toList.findIndex(client => sameId(client, sibling.getAttribute('data-id')));
      if (siblingIndex >= 0) {
        toIndex = siblingIndex;
      }
    }
    toList.splice(toIndex, 0, moved);

    const withPriority = (list, laneStatus) => list.map((client, index) => (
      Object.assign({}, client, { status: laneStatus, priority: index + 1 })
    ));
    if (sourceLane === targetLane) {
      clients[targetLane] = withPriority(toList, status);
    } else {
      clients[sourceLane] = withPriority(fromList, statusByLane[sourceLane]);
      clients[targetLane] = withPriority(toList, status);
    }

    // Dragula already moved the DOM node. Put it back so React can render the new order.
    this.drake.cancel(true);
    this.setState({ clients });

    fetch(`${API_URL}/${cardId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, priority: toIndex + 1 }),
    })
      .then(response => {
        if (!response.ok) {
          throw new Error('Failed to save client position');
        }
        return response.json();
      })
      .then(list => this.setState({ clients: this.groupClients(list) }))
      .catch(() => this.loadClients());
  }
  renderSwimlane(name, clients, ref) {
    return (
      <Swimlane name={name} clients={clients} dragulaRef={ref}/>
    );
  }

  render() {
    return (
      <div className="Board">
        <div className="container-fluid">
          <div className="row">
            <div className="col-md-4">
              {this.renderSwimlane('Backlog', this.state.clients.backlog, this.swimlanes.backlog)}
            </div>
            <div className="col-md-4">
              {this.renderSwimlane('In Progress', this.state.clients.inProgress, this.swimlanes.inProgress)}
            </div>
            <div className="col-md-4">
              {this.renderSwimlane('Complete', this.state.clients.complete, this.swimlanes.complete)}
            </div>
          </div>
        </div>
      </div>
    );
  }
}
